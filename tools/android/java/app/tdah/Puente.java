package app.tdah;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import java.io.OutputStream;
import org.json.JSONObject;

// Lo que la app pide al móvil (en la página se llama __movil; lo usa src/js/01b_movil.js)
public final class Puente {
  private final Principal a;
  Puente(Principal p) { a = p; }

  @JavascriptInterface public String permiso() { return a.permiso(); }
  @JavascriptInterface public void pedirPermiso() { a.runOnUiThread(new Runnable() { @Override public void run() { a.pedirPermiso(); } }); }
  @JavascriptInterface public boolean programar(String json) { try { Avisos.programar(a, json); return true; } catch (Exception e) { return false; } }
  @JavascriptInterface public void avisar(String json) { try { Avisos.ensenar(a, new JSONObject(json)); } catch (Exception e) { android.util.Log.w("Puente", e); } }
  @JavascriptInterface public String entregados() { return Avisos.entregados(a); }
  @JavascriptInterface public String aLaVista() { return Avisos.aLaVista(a); }
  @JavascriptInterface public String estado() { return Avisos.estado(a); }
  @JavascriptInterface public void ajuste(final String que) { a.runOnUiThread(new Runnable() { @Override public void run() { a.ajuste(que); } }); }
  @JavascriptInterface public void despertador(boolean si) { Avisos.despertador(a, si); }
  @JavascriptInterface public void olvidarTarde() { Avisos.olvidarTarde(a); }
  @JavascriptInterface public void cerrar(String k) { Avisos.cerrar(a, k); }
  @JavascriptInterface public void color(final String hex) { a.runOnUiThread(new Runnable() { @Override public void run() { a.color(hex); } }); }
  @JavascriptInterface public void copiar(String t) { ((ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("", t)); }
  @JavascriptInterface public boolean guardar(String nombre, String tipo, String b64) { return descarga(nombre, tipo, b64) != null; }
  // Una imagen, donde se buscan las fotos: en la galería, en su álbum
  @JavascriptInterface public boolean galeria(String nombre, String tipo, String b64) { return tipo.startsWith("image/") && guarda("content://media/external/images/media", "Pictures/" + a.getString(R.string.nombre), nombre, tipo, b64) != null; }
  @JavascriptInterface public boolean compartir(String nombre, String tipo, String b64) {
    Uri u = descarga(nombre, tipo, b64);
    if (u == null) return false;
    Intent i = new Intent(Intent.ACTION_SEND).setType(tipo).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    i.setClipData(ClipData.newRawUri("", u));
    a.startActivity(Intent.createChooser(i, null));
    return true;
  }

  // Al abrir para apuntar algo, el teclado sale solo
  @JavascriptInterface public void teclado() { a.runOnUiThread(new Runnable() { @Override public void run() { a.teclado(); } }); }

  // ---- Widget ----
  @JavascriptInterface public boolean widget(String json) { try { Widget.guardar(a, json); return true; } catch (Exception e) { return false; } }
  @JavascriptInterface public String widgetFaltan(String json) { try { return Widget.faltan(a, json); } catch (Exception e) { return "[]"; } }
  @JavascriptInterface public boolean widgetImagen(String nombre, String b64) { try { return Widget.imagen(a, nombre, b64); } catch (Exception e) { return false; } }
  @JavascriptInterface public String widgetHechos() { return Widget.hechos(a).toString(); }
  @JavascriptInterface public void widgetApuntados(String json) { try { Widget.apuntados(a, json); } catch (Exception e) { android.util.Log.w("Puente", e); } }
  @JavascriptInterface public boolean widgetPoner(boolean grande) { return Widget.poner(a, grande); }

  // A la carpeta Descargas
  private Uri descarga(String nombre, String tipo, String b64) { return guarda("content://media/external/downloads", "Download", nombre, tipo, b64); }
  private Uri guarda(String donde, String carpeta, String nombre, String tipo, String b64) {
    Uri u = null;
    try {
      ContentValues v = new ContentValues();
      v.put("_display_name", nombre.replaceAll("[\\\\/:*?\"<>|]", "-")); v.put("mime_type", tipo); v.put("relative_path", carpeta); v.put("is_pending", 1);
      u = a.getContentResolver().insert(Uri.parse(donde), v);
      OutputStream o = a.getContentResolver().openOutputStream(u);
      try { o.write(Base64.decode(b64, Base64.DEFAULT)); } finally { o.close(); }
      v.clear(); v.put("is_pending", 0);
      a.getContentResolver().update(u, v, null, null);
      return u;
    } catch (Exception e) {
      if (u != null) a.getContentResolver().delete(u, null, null);
      return null;
    }
  }
}
