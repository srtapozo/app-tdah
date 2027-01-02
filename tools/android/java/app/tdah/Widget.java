package app.tdah;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Bundle;
import android.util.Base64;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileOutputStream;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Los dos widgets: «Ahora toca» (Grande) y los dos botones (Pequeno). Todo sale de lo que deja la app; aquí no hay datos propios,
// salvo lo que se marca como hecho, que espera en una lista hasta que se abre la app.
final class Widget {
  static final String MIRAR = "app.tdah.WIDGET", HECHO = "app.tdah.HECHO", DESHACER = "app.tdah.DESHACER";
  private static final long ESPERA = 9000L; // lo que dura «Deshacer»

  private Widget() {}

  private static SharedPreferences caja(Context c) { return c.getSharedPreferences("widget", Context.MODE_PRIVATE); }
  private static File carpeta(Context c) { File d = new File(c.getFilesDir(), "widget"); d.mkdirs(); return d; }
  private static JSONObject datos(Context c) { try { return new JSONObject(caja(c).getString("datos", "{}")); } catch (JSONException e) { return new JSONObject(); } }
  static JSONArray hechos(Context c) { try { return new JSONArray(caja(c).getString("hechos", "[]")); } catch (JSONException e) { return new JSONArray(); } }

  // ---- Lo que manda la app ----
  static synchronized void guardar(Context c, String json) throws JSONException { caja(c).edit().putString("datos", new JSONObject(json).toString()).apply(); pintar(c); }
  // Borra los dibujos que ya no hacen falta y dice cuáles faltan
  static synchronized String faltan(Context c, String json) throws JSONException {
    JSONArray l = new JSONArray(json), no = new JSONArray();
    Set<String> si = new HashSet<>();
    for (int i = 0; i < l.length(); i++) { si.add(l.getString(i)); if (!new File(carpeta(c), l.getString(i)).isFile()) no.put(l.getString(i)); }
    File[] hay = carpeta(c).listFiles();
    if (hay != null) for (File f : hay) if (!si.contains(f.getName())) f.delete();
    return no.toString();
  }
  static synchronized boolean imagen(Context c, String nombre, String b64) throws Exception {
    if (!nombre.matches("[a-zA-Z0-9_-]{1,80}")) return false;
    File t = new File(carpeta(c), nombre + ".tmp");
    FileOutputStream o = new FileOutputStream(t);
    try { o.write(Base64.decode(b64, Base64.DEFAULT)); } finally { o.close(); }
    return t.renameTo(new File(carpeta(c), nombre));
  }
  // La app ya ha apuntado estas: fuera de la lista
  static synchronized void apuntados(Context c, String json) throws JSONException {
    JSONArray ya = new JSONArray(json), l = hechos(c), q = new JSONArray();
    for (int i = 0; i < l.length(); i++) { boolean esta = false; for (int j = 0; j < ya.length(); j++) if (ya.getString(j).equals(l.getJSONObject(i).optString("k"))) esta = true; if (!esta) q.put(l.getJSONObject(i)); }
    caja(c).edit().putString("hechos", q.toString()).remove("recien").apply();
    pintar(c);
  }

  // ---- Los botones ----
  static synchronized void marcar(Context c, String k) {
    JSONArray cosas = datos(c).optJSONArray("cosas"), l = hechos(c);
    if (k == null || Toca.hecha(l, k)) { pintar(c); return; }
    try {
      for (int i = 0; cosas != null && i < cosas.length(); i++) {
        JSONObject x = cosas.getJSONObject(i);
        if (!k.equals(x.optString("k"))) continue;
        long ahora = System.currentTimeMillis();
        l.put(new JSONObject().put("k", k).put("at", ahora).put("m", x.optJSONArray("m")));
        caja(c).edit().putString("hechos", l.toString()).putString("recien", new JSONObject().put("k", k).put("t", x.optString("t")).put("at", ahora).toString()).apply();
        Avisos.retirar(c, l);
        break;
      }
    } catch (JSONException e) { android.util.Log.w("Widget", e); }
    pintar(c);
  }
  static synchronized void deshacer(Context c, String k) {
    JSONArray l = hechos(c), q = new JSONArray();
    for (int i = 0; i < l.length(); i++) if (!l.optJSONObject(i).optString("k").equals(k)) q.put(l.optJSONObject(i));
    caja(c).edit().putString("hechos", q.toString()).remove("recien").apply();
    Avisos.repasar(c, Avisos.LISTA);
    pintar(c);
  }

  // ---- Pintar ----
  static synchronized void pintar(Context c) {
    try {
      AppWidgetManager m = AppWidgetManager.getInstance(c);
      int[] g = m.getAppWidgetIds(new ComponentName(c, Grande.class)), p = m.getAppWidgetIds(new ComponentName(c, Pequeno.class));
      if (g.length + p.length == 0) { alarma(c, Long.MAX_VALUE); return; }
      long ahora = System.currentTimeMillis();
      JSONObject d = datos(c);
      Toca t = Toca.elegir(d, hechos(c), ahora);
      JSONObject a = Toca.aspecto(d, ahora, t), r = null;
      try { r = new JSONObject(caja(c).getString("recien", "")); } catch (JSONException e) { r = null; }
      if (r != null && ahora - r.optLong("at") >= ESPERA - 500) r = null;
      for (int id : g) m.updateAppWidget(id, grande(c, m.getAppWidgetOptions(id), t, a, r));
      for (int id : p) m.updateAppWidget(id, pequeno(c, m.getAppWidgetOptions(id), a));
      if (r != null) alarma(c, r.optLong("at") + ESPERA); else alarma(c, t.cambia);
    } catch (RuntimeException e) { android.util.Log.w("Widget", e); }
  }

  private static RemoteViews grande(Context c, Bundle o, Toca t, JSONObject a, JSONObject r) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.grande);
    int w = ancho(o, 360), h = alto(o, 170), col[] = colores(a);
    v.setImageViewBitmap(R.id.fondo, fondo(c, w, h, a, col[0], true));
    boolean serif = a != null && a.optInt("serif") == 1, arriba = a != null && a.optInt("arriba") == 1;
    v.setViewVisibility(R.id.hora, arriba ? View.GONE : View.VISIBLE); v.setViewVisibility(R.id.hora_arriba, arriba ? View.VISIBLE : View.GONE);
    int tit = serif ? R.id.titulo_serif : R.id.titulo;
    v.setViewVisibility(R.id.titulo, serif ? View.GONE : View.VISIBLE); v.setViewVisibility(R.id.titulo_serif, serif ? View.VISIBLE : View.GONE);
    float letra = Math.max(.9f, Math.min(1.2f, c.getResources().getConfiguration().fontScale));
    v.setTextViewText(R.id.cabeza, r != null ? "HECHO" : t.cabeza); v.setTextColor(R.id.cabeza, col[2]); v.setTextViewTextSize(R.id.cabeza, TypedValue.COMPLEX_UNIT_DIP, 11.5f * letra);
    v.setTextViewText(tit, r != null ? "✓ " + r.optString("t") : t.titulo); v.setTextColor(tit, col[1]); v.setTextViewTextSize(tit, TypedValue.COMPLEX_UNIT_DIP, 18f * letra);
    v.setInt(tit, "setMaxLines", h < 130 ? 1 : 2);
    String luego = r != null ? "" : t.luego;
    v.setTextViewText(R.id.luego, luego); v.setTextColor(R.id.luego, col[2]); v.setTextViewTextSize(R.id.luego, TypedValue.COMPLEX_UNIT_DIP, 12.5f * letra);
    v.setViewVisibility(R.id.luego, luego.isEmpty() || h < 150 ? View.GONE : View.VISIBLE);
    boolean hay = r != null || !t.boton.isEmpty();
    v.setViewVisibility(R.id.ok, hay ? View.VISIBLE : View.INVISIBLE);
    v.setTextViewText(R.id.ok_t, r != null ? "Deshacer" : t.clave.isEmpty() ? t.boton : "✓ " + t.boton); v.setTextColor(R.id.ok_t, r != null ? col[1] : col[4]); v.setInt(R.id.ok_f, "setColorFilter", r != null ? col[5] : col[3]);
    v.setOnClickPendingIntent(R.id.ok, r != null ? orden(c, DESHACER, r.optString("k")) : t.clave.isEmpty() ? abrir(c, t.ir) : orden(c, HECHO, t.clave));
    v.setOnClickPendingIntent(R.id.fondo, abrir(c, t.ir.contains("?") ? "#/hoy" : t.ir)); // las preguntas, solo con el botón
    mas(c, v, a, col);
    return v;
  }
  private static RemoteViews pequeno(Context c, Bundle o, JSONObject a) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.pequeno);
    int col[] = colores(a);
    v.setImageViewBitmap(R.id.fondo, fondo(c, ancho(o, 170), alto(o, 170), a, col[0], false));
    v.setOnClickPendingIntent(R.id.fondo, abrir(c, "#/hoy"));
    v.setOnClickPendingIntent(R.id.sos, abrir(c, "#/rescate"));
    mas(c, v, a, col);
    return v;
  }
  private static void mas(Context c, RemoteViews v, JSONObject a, int[] col) {
    v.setImageViewResource(R.id.mas_f, a != null && a.optInt("cuadro") == 1 ? R.drawable.cuadro : R.drawable.circulo);
    v.setInt(R.id.mas_f, "setColorFilter", col[6]); v.setInt(R.id.mas_s, "setColorFilter", col[7]);
    v.setOnClickPendingIntent(R.id.mas, abrir(c, "#/hoy?apuntar=1"));
  }

  // Panel, texto, suave, botón, su texto, botón suave, «+» y su signo. Sin datos aún, los del logo
  private static int[] colores(JSONObject a) {
    int[] r = { 0xff0f1633, 0xffffffff, 0xffb9c2de, 0xffffb201, 0xff10131f, 0xff263056, 0xffffb201, 0xff10131f };
    JSONArray l = a == null ? null : a.optJSONArray("c");
    for (int i = 0; l != null && i < 8; i++) try { r[i] = Color.parseColor(l.optString(i)); } catch (RuntimeException e) { android.util.Log.w("Widget", e); }
    return r;
  }
  private static int ancho(Bundle o, int si) { int n = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH); return n > 0 ? n : si; }
  private static int alto(Bundle o, int si) { int n = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT); return n > 0 ? n : si; }

  // El panel con las esquinas redondas y el dibujo: a la izquierda y fundido en el grande; arriba en el pequeño
  private static Bitmap fondo(Context c, int wd, int hd, JSONObject a, int panel, boolean grande) {
    float k = Math.min(c.getResources().getDisplayMetrics().density, 1100f / Math.max(wd, hd));
    int w = Math.max(1, Math.round(wd * k)), h = Math.max(1, Math.round(hd * k));
    Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
    Canvas x = new Canvas(b);
    x.drawColor(panel);
    Rect caja = grande ? new Rect(0, 0, Math.round(w * .45f), h) : new Rect(0, 0, w, Math.round(h * .58f));
    Bitmap i = a == null ? null : BitmapFactory.decodeFile(new File(carpeta(c), a.optString("i")).getPath());
    if (i != null) {
      float z = Math.max(caja.width() / (float) i.getWidth(), caja.height() / (float) i.getHeight()), cw = caja.width() / z, ch = caja.height() / z;
      float ix = Math.max(0, Math.min(i.getWidth() - cw, (float) a.optDouble("x", .5) * i.getWidth() - cw / 2)), iy = Math.max(0, Math.min(i.getHeight() - ch, (float) a.optDouble("y", .5) * i.getHeight() - ch / 2));
      x.drawBitmap(i, new Rect(Math.round(ix), Math.round(iy), Math.round(ix + cw), Math.round(iy + ch)), caja, new Paint(Paint.FILTER_BITMAP_FLAG));
      i.recycle();
      if (grande) { Paint f = new Paint(); f.setShader(new LinearGradient(caja.right * .72f, 0, caja.right, 0, panel & 0xffffff, panel, Shader.TileMode.CLAMP)); x.drawRect(caja.right * .72f, 0, caja.right + 1, h, f); }
    } else if (a == null) { // sin datos: el faro
      android.graphics.drawable.Drawable d = c.getResources().getDrawable(R.drawable.icono_dibujo, null);
      int m = Math.round(Math.min(caja.width(), caja.height()) * 1.25f); d.setBounds(caja.centerX() - m / 2, caja.centerY() - m / 2, caja.centerX() + m / 2, caja.centerY() + m / 2); x.save(); x.clipRect(caja); d.draw(x); x.restore();
    }
    Bitmap s = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    p.setShader(new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
    new Canvas(s).drawRoundRect(new RectF(0, 0, w, h), 24 * k, 24 * k, p);
    b.recycle();
    return s;
  }

  private static PendingIntent abrir(Context c, String ir) {
    Intent i = new Intent(c, Principal.class).setAction("widget:" + ir).putExtra("ir", ir).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    return PendingIntent.getActivity(c, ("w" + ir).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }
  private static PendingIntent orden(Context c, String que, String k) {
    return PendingIntent.getBroadcast(c, (que + k).hashCode(), new Intent(c, Receptor.class).setAction(que).putExtra("k", k), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }
  // No despierta el móvil: si está con la pantalla apagada, cambia al encenderla
  private static void alarma(Context c, long t) {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Receptor.class).setAction(MIRAR), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    am.cancel(p);
    if (t == Long.MAX_VALUE) return;
    try { am.setExact(AlarmManager.RTC, t, p); } catch (SecurityException e) { am.set(AlarmManager.RTC, t, p); }
  }

  // Pide al móvil que lo ponga en la pantalla de inicio. false si ese móvil no deja pedirlo
  static boolean poner(Context c, boolean grande) {
    try {
      AppWidgetManager m = AppWidgetManager.getInstance(c);
      if (!(Boolean) AppWidgetManager.class.getMethod("isRequestPinAppWidgetSupported").invoke(m)) return false;
      return (Boolean) AppWidgetManager.class.getMethod("requestPinAppWidget", ComponentName.class, Bundle.class, PendingIntent.class).invoke(m, new ComponentName(c, grande ? Grande.class : Pequeno.class), null, null);
    } catch (Exception e) { return false; }
  }
}
