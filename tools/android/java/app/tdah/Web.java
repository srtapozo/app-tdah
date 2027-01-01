package app.tdah;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Los archivos de la app. Se abre siempre con los que ya hay en el móvil (los que trae la apk o los últimos bajados), también sin internet.
// Mientras, se mira si en la web hay una versión nueva: se baja entera, se comprueba la huella de cada pieza y se usa la próxima vez.
final class Web {
  static final String ORIGEN = "https://srtapozo.github.io", CAMINO = "/app-tdah/", BASE = ORIGEN + CAMINO;
  private static final Pattern PIEZAS = Pattern.compile("(?:href|src)=\"(web/[^\"]+)\""), IMAGENES = Pattern.compile("url\\(((?:img/|letra)[^)]+)\\)"), MARCA = Pattern.compile("web/app\\.js\\?v=(\\w+)");

  private final Context c;
  private final SharedPreferences caja;
  private volatile File sitio; // null: los que trae la apk

  Web(Context ctx) {
    c = ctx.getApplicationContext();
    caja = c.getSharedPreferences("web", Context.MODE_PRIVATE);
    int v = 0;
    try { v = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { android.util.Log.w("Web", e); }
    // Con una apk nueva, lo suyo es lo más nuevo
    if (caja.getInt("apk", 0) != v) caja.edit().putInt("apk", v).remove("marca").apply();
    elegir();
  }

  // Pasa a usar lo último que esté completo y borra lo demás
  void elegir() {
    String m = caja.getString("marca", "");
    File d = m.isEmpty() ? null : new File(raiz(), m);
    sitio = d != null && new File(d, "index.html").isFile() ? d : null;
    File[] l = raiz().listFiles();
    if (l != null) for (File f : l) if (!f.equals(sitio)) borrar(f);
  }
  boolean hayNueva() { String m = caja.getString("marca", ""); return !m.isEmpty() && (sitio == null || !sitio.getName().equals(m)); }

  private File raiz() { File d = new File(c.getFilesDir(), "web"); d.mkdirs(); return d; }

  InputStream abrir(String ruta) throws IOException {
    if (ruta.contains("..") || ruta.startsWith("/")) throw new IOException("ruta rara");
    File d = sitio;
    return d == null ? c.getAssets().open("app/" + ruta) : new FileInputStream(new File(d, ruta));
  }

  static String tipo(String ruta) {
    String e = ruta.substring(ruta.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
    switch (e) {
      case "html": return "text/html";
      case "css": return "text/css";
      case "js": return "text/javascript";
      case "webp": return "image/webp";
      case "png": return "image/png";
      case "svg": return "image/svg+xml";
      case "woff2": return "font/woff2";
      default: return "application/octet-stream";
    }
  }

  // Fuera del hilo de la pantalla. true si ha dejado lista una versión nueva
  synchronized boolean mirar() {
    File nuevo = null;
    try {
      byte[] index = bajar(BASE + "?t=" + System.currentTimeMillis());
      String html = new String(index, "UTF-8"), marca = marca(html);
      if (marca == null || marca.equals(marca(new String(leer(abrir("index.html")), "UTF-8"))) || marca.equals(caja.getString("marca", ""))) return false;
      nuevo = new File(raiz(), marca);
      borrar(nuevo);
      Set<String> piezas = new LinkedHashSet<>();
      for (Matcher m = PIEZAS.matcher(html); m.find();) piezas.add(m.group(1));
      for (String p : piezas.toArray(new String[0])) {
        byte[] b = pieza(nuevo, p);
        if (p.startsWith("web/app.css")) for (Matcher m = IMAGENES.matcher(new String(b, "UTF-8")); m.find();) piezas.add("web/" + m.group(1));
      }
      for (String p : piezas) if (!new File(nuevo, sinHuella(p)).isFile()) pieza(nuevo, p);
      guardar(new File(nuevo, "index.html"), index); // el último: si está, está todo
      caja.edit().putString("marca", marca).commit();
      return true;
    } catch (Exception e) {
      if (nuevo != null) borrar(nuevo);
      return false;
    }
  }

  private byte[] pieza(File d, String p) throws Exception {
    String ruta = sinHuella(p), huella = p.contains("?v=") ? p.substring(p.indexOf("?v=") + 3) : "";
    if (huella.length() < 10 || ruta.contains("..")) throw new IOException("sin huella: " + p);
    byte[] b;
    try { b = leer(abrir(ruta)); if (!hex(b).startsWith(huella)) b = null; } catch (IOException e) { b = null; } // las que no cambian no se bajan otra vez
    if (b == null) b = bajar(BASE + p);
    if (!hex(b).startsWith(huella)) throw new IOException("no llega entera: " + p);
    guardar(new File(d, ruta), b);
    return b;
  }

  private static String sinHuella(String p) { int i = p.indexOf('?'); return i < 0 ? p : p.substring(0, i); }
  private static String marca(String html) { Matcher m = MARCA.matcher(html); return m.find() ? m.group(1) : null; }

  private static byte[] bajar(String u) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(u).openConnection();
    try {
      h.setConnectTimeout(10000); h.setReadTimeout(20000); h.setUseCaches(false);
      if (h.getResponseCode() != 200 || !h.getURL().toString().startsWith(BASE)) throw new IOException(u + " " + h.getResponseCode());
      return leer(h.getInputStream());
    } finally { h.disconnect(); }
  }
  static byte[] leer(InputStream in) throws IOException {
    try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; for (int n; (n = in.read(b)) > 0;) o.write(b, 0, n); return o.toByteArray(); } finally { in.close(); }
  }
  private static void guardar(File f, byte[] b) throws IOException { f.getParentFile().mkdirs(); FileOutputStream o = new FileOutputStream(f); try { o.write(b); } finally { o.close(); } }
  private static void borrar(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) borrar(x); f.delete(); }
  private static String hex(byte[] b) throws Exception { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x)); return s.toString(); }
}
