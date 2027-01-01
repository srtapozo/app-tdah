package app.tdah;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.notification.StatusBarNotification;
import java.util.Iterator;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Los avisos con la app cerrada. La app deja aquí la lista de los próximos días y el móvil los enseña a su hora, sin servidor.
// Hay una sola alarma puesta: la del siguiente. Al sonar, enseña lo que toca y pone la que sigue.
final class Avisos {
  private static final String CANAL = "avisos";
  private static final long HORA = 3600000L;

  private Avisos() {}

  private static SharedPreferences caja(Context c) { return c.getSharedPreferences("avisos", Context.MODE_PRIVATE); }
  private static NotificationManager gestor(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
  private static JSONArray lista(Context c) { try { return new JSONArray(caja(c).getString("lista", "[]")); } catch (JSONException e) { return new JSONArray(); } }
  private static JSONObject dados(Context c) { try { return new JSONObject(caja(c).getString("dados", "{}")); } catch (JSONException e) { return new JSONObject(); } }

  static synchronized void programar(Context c, String json) throws JSONException {
    caja(c).edit().putString("lista", new JSONArray(json).toString()).apply();
    repasar(c);
  }

  // Lo ya enseñado, con el mismo formato que apunta sw.js en la web
  static synchronized String entregados(Context c) {
    try { return new JSONObject().put("at", caja(c).getLong("ultimo", 0)).put("keys", dados(c)).toString(); } catch (JSONException e) { return "{\"at\":0,\"keys\":{}}"; }
  }

  // Enseña lo que toca y deja puesta la alarma del siguiente
  static synchronized void repasar(Context c) {
    long ahora = System.currentTimeMillis(), siguiente = Long.MAX_VALUE;
    JSONArray l = lista(c);
    JSONObject d = dados(c);
    JSONArray hechos = Widget.hechos(c);
    for (int i = 0; i < l.length(); i++) {
      JSONObject x = l.optJSONObject(i);
      if (x == null) continue;
      long t = x.optLong("at");
      String k = x.optString("key");
      if (Toca.callado(hechos, k)) continue; // ya se marcó en el widget
      if (t > ahora + 500) { siguiente = Math.min(siguiente, t); continue; }
      // Con el móvil apagado: lo de las últimas 12 horas, salvo lo que solo tiene sentido en su momento
      if (d.has(k) || ahora - t > 12 * HORA || (ahora - t > 10 * 60000L && k.matches("^(ds|de|me|nq|love):.*"))) continue;
      ensenar(c, x);
      d = dados(c);
    }
    alarma(c, siguiente);
  }

  static synchronized void ensenar(Context c, JSONObject x) {
    String k = x.optString("key", "aviso"), titulo = x.optString("title"), texto = x.optString("body");
    canal(c);
    Notification.Builder b = new Notification.Builder(c)
      .setSmallIcon(R.drawable.aviso).setColor(0xffffb201).setContentTitle(titulo).setContentText(texto)
      .setStyle(new Notification.BigTextStyle().bigText(texto)).setAutoCancel(true).setShowWhen(true)
      .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(abrir(c, k, x.optString("url", "#/hoy")));
    try { Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, CANAL); } catch (Exception e) { return; }
    if (k.matches("^(t|sp|h|p):.*")) b.addAction(new Notification.Action.Builder(null, "Hecho", abrir(c, "ok" + k, "#/hoy?done=" + android.net.Uri.encode(k))).build());
    gestor(c).notify(k, 1, b.build());
    apuntar(c, k);
  }

  private static void apuntar(Context c, String k) {
    long ahora = System.currentTimeMillis();
    JSONObject d = dados(c);
    for (Iterator<String> i = d.keys(); i.hasNext();) if (ahora - d.optLong(i.next()) > 72 * HORA) i.remove();
    try { d.put(k, ahora); } catch (JSONException e) { return; }
    caja(c).edit().putString("dados", d.toString()).putLong("ultimo", ahora).apply();
  }

  private static PendingIntent abrir(Context c, String k, String url) {
    Intent i = new Intent(c, Principal.class).setAction("ver:" + k).putExtra("ir", url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    return PendingIntent.getActivity(c, k.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  private static void alarma(Context c, long t) {
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Receptor.class).setAction("app.tdah.TOCA"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    am.cancel(p);
    if (t == Long.MAX_VALUE) return;
    try { am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); } catch (SecurityException e) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); }
  }

  private static void canal(Context c) {
    NotificationChannel ch = new NotificationChannel(CANAL, "Recordatorios", 4);
    ch.setDescription("Lo que has pedido que te recuerde");
    ch.enableVibration(true);
    ch.setVibrationPattern(new long[] { 0, 120, 60, 120 });
    try { NotificationManager.class.getMethod("createNotificationChannel", NotificationChannel.class).invoke(gestor(c), ch); } catch (Exception e) { android.util.Log.w("Avisos", e); }
  }

  static boolean permitidos(Context c) {
    try { return (Boolean) NotificationManager.class.getMethod("areNotificationsEnabled").invoke(gestor(c)); } catch (Exception e) { return true; }
  }

  // Las que están ahora mismo a la vista, para retirar la de una toma ya apuntada
  static String aLaVista(Context c) {
    JSONArray l = new JSONArray();
    for (StatusBarNotification n : gestor(c).getActiveNotifications()) if (n.getTag() != null) l.put(n.getTag());
    return l.toString();
  }
  // Quita de la vista los de algo que se acaba de marcar en el widget, y no avisa más de ello
  static synchronized void retirar(Context c, JSONArray hechos) {
    for (StatusBarNotification n : gestor(c).getActiveNotifications()) if (n.getTag() != null && Toca.callado(hechos, n.getTag())) cerrar(c, n.getTag());
    repasar(c);
  }
  static void cerrar(Context c, String k) { gestor(c).cancel(k, 1); }
}
