package app.tdah;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

// La pantalla: la misma app de la web, en su misma dirección (así es una app web normal, con su sincronización y todo lo suyo)
public class Principal extends Activity {
  private static final int ARCHIVO = 1, PERMISO = 2;
  private static final String AVISOS = "android.permission.POST_NOTIFICATIONS";
  private WebView w;
  private Web web;
  private ValueCallback<Uri[]> espera;
  private Uri foto;
  private boolean lista;
  private String pendiente;
  private long fuera;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new Web(this);
    montar();
    // Abrirla otra vez desde «recientes» no repite el aviso que la abrió
    boolean deNuevo = b != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
    abrir(deNuevo ? null : destino(getIntent()));
  }

  private void montar() {
    w = new WebView(this);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setTextZoom(100); // el tamaño de letra se elige en los ajustes de la app
    w.setBackgroundColor(Color.TRANSPARENT);
    w.addJavascriptInterface(new Puente(this), "__movil");
    w.setWebViewClient(new Cliente());
    w.setWebChromeClient(new Ventanas());
    setContentView(w, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
  }

  private void abrir(String ir) { lista = false; w.loadUrl(Web.BASE + (ir == null ? "#/hoy" : ir)); }

  // Solo se acepta ir a una pantalla de la app
  private static String destino(Intent i) { String ir = i == null ? null : i.getStringExtra("ir"); return ir != null && ir.startsWith("#/") ? ir : null; }

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    String ir = destino(i);
    if (ir == null) return;
    if (lista) ir(ir); else pendiente = ir;
  }
  private void ir(String ir) { w.evaluateJavascript("location.hash = " + JSONObject.quote(ir), null); }

  @Override protected void onStart() {
    super.onStart();
    Avisos.repasar(this, Avisos.ABRIR);
    Ronda.poner(this);
    Widget.pintar(this);
    if (lista) w.evaluateJavascript("globalThis.__movilVuelve && __movilVuelve()", null); // lo marcado en el widget
    // Tras un rato fuera, si ha llegado una versión nueva se pone sin molestar
    if (fuera > 0 && SystemClock.elapsedRealtime() - fuera > 10 * 60000L && web.hayNueva()) { web.elegir(); String u = w.getUrl(); int h = u == null ? -1 : u.indexOf('#'); lista = false; w.loadUrl(Web.BASE + "?n=" + System.currentTimeMillis() + (h < 0 ? "#/hoy" : u.substring(h))); }
    new Thread(new Runnable() { @Override public void run() { web.mirar(); } }).start();
  }
  @Override protected void onStop() { super.onStop(); fuera = SystemClock.elapsedRealtime(); }
  @Override protected void onDestroy() { if (w != null) { ((ViewGroup) w.getParent()).removeView(w); w.destroy(); w = null; } super.onDestroy(); }

  @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else moveTaskToBack(true); }

  // ---- Permiso de avisos ----
  String permiso() {
    if (Avisos.permitidos(this) && (Build.VERSION.SDK_INT < 33 || checkSelfPermission(AVISOS) == PackageManager.PERMISSION_GRANTED)) return "granted";
    return Build.VERSION.SDK_INT >= 33 && (!getPreferences(0).getBoolean("pedido", false) || shouldShowRequestPermissionRationale(AVISOS)) ? "default" : "denied";
  }
  void pedirPermiso() {
    if ("default".equals(permiso())) { getPreferences(0).edit().putBoolean("pedido", true).apply(); requestPermissions(new String[] { AVISOS }, PERMISO); return; }
    if ("denied".equals(permiso())) try { startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName())); } catch (ActivityNotFoundException e) { android.util.Log.w("Principal", e); }
    contestar();
  }
  @Override public void onRequestPermissionsResult(int n, String[] p, int[] r) { if (n == PERMISO) contestar(); }
  private void contestar() { if (w != null) w.evaluateJavascript("globalThis.__movilPermiso && __movilPermiso(" + JSONObject.quote(permiso()) + ")", null); }

  // ---- Abrir justo la pantalla de ajustes del móvil que hace falta ----
  // «Inicio automático» en cada marca. Si no está, la ficha de la app, que lo lleva todo
  private static final String[][] INICIO = {
    { "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity" },
    { "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
    { "com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
    { "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity" },
    { "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity" },
    { "com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity" },
  };
  void ajuste(String que) {
    String yo = getPackageName();
    Uri u = Uri.parse("package:" + yo);
    List<Intent> l = new ArrayList<>();
    if ("inicio".equals(que)) for (String[] x : INICIO) l.add(new Intent().setComponent(new ComponentName(x[0], x[1])));
    if ("bateria".equals(que)) {
      l.add(new Intent().setComponent(new ComponentName("com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity")).putExtra("package_name", yo).putExtra("package_label", getString(R.string.nombre)));
      l.add(new Intent("android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", u));
    }
    if ("avisos".equals(que)) l.add(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", yo));
    l.add(new Intent("android.settings.APPLICATION_DETAILS_SETTINGS", u));
    for (Intent i : l) try { startActivity(i); return; } catch (RuntimeException e) { android.util.Log.i("Principal", "no está: " + i); }
  }

  void teclado() {
    w.postDelayed(new Runnable() { @Override public void run() { if (w == null) return; w.requestFocus(); ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).showSoftInput(w, 0); } }, 250);
  }

  // ---- Barras del móvil, del color de la temática ----
  void color(String hex) {
    int c;
    try { c = Color.parseColor(hex); } catch (IllegalArgumentException e) { return; }
    Window v = getWindow();
    v.setStatusBarColor(c);
    v.setNavigationBarColor(c);
    boolean claro = 0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c) > 150;
    int f = v.getDecorView().getSystemUiVisibility(), luz = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10;
    v.getDecorView().setSystemUiVisibility(claro ? f | luz : f & ~luz);
    v.getDecorView().setBackgroundColor(c);
  }

  // ---- Páginas ----
  private final class Cliente extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      String p = u.getPath();
      if (!"GET".equals(r.getMethod()) || !Web.ORIGEN.equals(u.getScheme() + "://" + u.getAuthority()) || p == null || !p.startsWith(Web.CAMINO)) return null;
      String ruta = p.substring(Web.CAMINO.length());
      if (ruta.isEmpty()) ruta = "index.html";
      Map<String, String> h = new HashMap<>();
      h.put("Cache-Control", "no-store");
      try { return new WebResourceResponse(Web.tipo(ruta), "UTF-8", 200, "OK", h, web.abrir(ruta)); } catch (IOException e) { return new WebResourceResponse("text/plain", "UTF-8", 404, "No esta", h, new ByteArrayInputStream(new byte[0])); }
    }
    // Lo de fuera se abre en el navegador, nunca aquí dentro
    @SuppressWarnings("deprecation")
    @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
      if (url.startsWith(Web.BASE)) return false;
      if (url.matches("(?i)^(https?|mailto|tel):.*")) try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { android.util.Log.w("Principal", e); }
      return true;
    }
    @Override public void onPageFinished(WebView v, String url) { lista = true; if (pendiente != null) { ir(pendiente); pendiente = null; } }
    // Si el móvil cierra la página por falta de memoria, se vuelve a abrir
    public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      if (v != w) return true;
      ((ViewGroup) w.getParent()).removeView(w); w.destroy();
      montar(); abrir(null);
      return true;
    }
  }

  // ---- Elegir archivos y hacer fotos ----
  private final class Ventanas extends WebChromeClient {
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (espera != null) espera.onReceiveValue(null);
      espera = cb;
      boolean img = p.getAcceptTypes().length > 0;
      for (String t : p.getAcceptTypes()) if (!t.startsWith("image/")) img = false;
      Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(img ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
      Intent ch = Intent.createChooser(i, null);
      foto = null;
      if (img) try {
        ContentValues x = new ContentValues();
        x.put("_display_name", "foto-" + System.currentTimeMillis() + ".jpg"); x.put("mime_type", "image/jpeg");
        foto = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, x);
        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, foto).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        cam.setClipData(ClipData.newRawUri("", foto));
        ch.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { cam });
      } catch (Exception e) { foto = null; }
      try { startActivityForResult(ch, ARCHIVO); } catch (ActivityNotFoundException e) { soltar(null); return false; }
      return true;
    }
  }
  private void soltar(Uri[] l) { ValueCallback<Uri[]> cb = espera; espera = null; if (cb != null) cb.onReceiveValue(l); }

  @Override protected void onActivityResult(int n, int r, Intent d) {
    super.onActivityResult(n, r, d);
    if (n != ARCHIVO) return;
    Uri[] l = null;
    if (r == RESULT_OK && d != null && d.getClipData() != null && d.getClipData().getItemCount() > 0 && !(foto != null && foto.equals(d.getClipData().getItemAt(0).getUri()))) { ClipData cd = d.getClipData(); l = new Uri[cd.getItemCount()]; for (int i = 0; i < l.length; i++) l[i] = cd.getItemAt(i).getUri(); }
    else if (r == RESULT_OK && d != null && d.getData() != null) l = new Uri[] { d.getData() };
    else if (r == RESULT_OK && foto != null) l = new Uri[] { foto };
    if (foto != null && (l == null || !foto.equals(l[0]))) try { getContentResolver().delete(foto, null, null); } catch (Exception e) { android.util.Log.w("Principal", e); }
    foto = null;
    soltar(l);
  }
}
