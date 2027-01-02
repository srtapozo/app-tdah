package app.tdah;

import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// Los avisos con la app cerrada. La app deja aquí la lista de los próximos días y el móvil los enseña a su hora, sin servidor.
// Cada aviso lleva su propia alarma (hasta MAX): si el móvil se salta una, las demás siguen puestas. La medicación va como un despertador,
// que es lo que el móvil menos retrasa. Además, Ronda pasa cada cuarto de hora por si alguna no ha sonado.
final class Avisos {
  private static final String CANAL = "avisos", SALUD = "salud", TOCA = "app.tdah.TOCA";
  private static final long MINUTO = 60000L, HORA = 3600000L;
  private static final int MAX = 60;
  // Quién repasa la lista: una alarma a su hora, la ronda, el arranque del móvil o la persona al abrir la app
  static final String ALARMA = "alarma", RONDA = "ronda", ARRANQUE = "arranque", ABRIR = "abrir", LISTA = "lista";
  private static String puestas; // las alarmas que ya están puestas. Solo en memoria: si el móvil cierra la app a la fuerza, se ponen todas otra vez

  private Avisos() {}

  private static SharedPreferences caja(Context c) { return c.getSharedPreferences("avisos", Context.MODE_PRIVATE); }
  private static NotificationManager gestor(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
  private static JSONArray lista(Context c) { try { return new JSONArray(caja(c).getString("lista", "[]")); } catch (JSONException e) { return new JSONArray(); } }
  private static JSONObject dados(Context c) { try { return new JSONObject(caja(c).getString("dados", "{}")); } catch (JSONException e) { return new JSONObject(); } }

  static synchronized void programar(Context c, String json) throws JSONException {
    caja(c).edit().putString("lista", new JSONArray(json).toString()).apply();
    repasar(c, LISTA);
  }

  // Lo ya enseñado, con el mismo formato que apunta sw.js en la web
  static synchronized String entregados(Context c) {
    try { return new JSONObject().put("at", caja(c).getLong("ultimo", 0)).put("keys", dados(c)).toString(); } catch (JSONException e) { return "{\"at\":0,\"keys\":{}}"; }
  }

  // Enseña lo que toca y deja puestas las alarmas de lo siguiente
  static synchronized void repasar(Context c, String via) {
    long ahora = System.currentTimeMillis();
    JSONArray l = lista(c);
    JSONObject d = dados(c);
    JSONArray hechos = Widget.hechos(c);
    boolean deja = permitidos(c);
    TreeMap<Long, Boolean> horas = new TreeMap<>(); // cada hora, y si es de salud
    for (int i = 0; i < l.length(); i++) {
      JSONObject x = l.optJSONObject(i);
      if (x == null) continue;
      long t = x.optLong("at");
      String k = x.optString("key");
      if (Toca.callado(hechos, k)) continue; // ya se marcó en el widget
      if (t > ahora + 500) { horas.put(t, k.startsWith("h:") || Boolean.TRUE.equals(horas.get(t))); continue; }
      // Sin permiso no se apunta como enseñado: saldrá en cuanto lo haya
      if (!deja || d.has(k)) continue;
      // La prueba solo vale si suena sola
      if (k.startsWith("pr:")) { if (via.equals(ABRIR) || via.equals(LISTA) || ahora - t > 5 * MINUTO) continue; }
      // Con el móvil apagado: lo de las últimas 12 horas, salvo lo que solo tiene sentido en su momento
      else if (ahora - t > 12 * HORA || (ahora - t > 10 * MINUTO && k.matches("^(ds|de|me|nq|love):.*"))) continue;
      if (ahora - t > 3 * MINUTO && (via.equals(ABRIR) || via.equals(RONDA))) tarde(c, ahora);
      ensenar(c, x);
      d = dados(c);
    }
    alarmas(c, horas, ahora);
  }

  // Los que no sonaron a su hora con el móvil encendido: así la app sabe que los está frenando, y lo dice
  private static void tarde(Context c, long ahora) {
    JSONArray l = tardes(c, ahora);
    l.put(ahora);
    caja(c).edit().putString("tarde", l.toString()).apply();
  }
  private static JSONArray tardes(Context c, long ahora) {
    JSONArray q = new JSONArray();
    try { JSONArray l = new JSONArray(caja(c).getString("tarde", "[]")); for (int i = 0; i < l.length(); i++) if (ahora - l.optLong(i) < 72 * HORA) q.put(l.optLong(i)); } catch (JSONException e) { return q; }
    return q;
  }
  static void olvidarTarde(Context c) { caja(c).edit().remove("tarde").apply(); }

  static synchronized void ensenar(Context c, JSONObject x) {
    String k = x.optString("key", "aviso"), titulo = x.optString("title"), texto = x.optString("body"), canal = canal(c, k.startsWith("h:"));
    Notification.Builder b = new Notification.Builder(c)
      .setSmallIcon(R.drawable.aviso).setColor(0xffffb201).setContentTitle(titulo).setContentText(texto)
      .setStyle(new Notification.BigTextStyle().bigText(texto)).setAutoCancel(true).setShowWhen(true)
      .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
      .setContentIntent(abrir(c, k, x.optString("url", "#/hoy")));
    try { Notification.Builder.class.getMethod("setChannelId", String.class).invoke(b, canal); } catch (Exception e) { return; }
    if (k.matches("^(t|sp|h|p):.*")) b.addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(c, R.drawable.aviso), "Hecho", abrir(c, "ok" + k, "#/hoy?done=" + android.net.Uri.encode(k))).build());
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

  private static PendingIntent toque(Context c, int n) {
    return PendingIntent.getBroadcast(c, 100 + n, new Intent(c, Receptor.class).setAction(TOCA).setData(Uri.parse("aviso:" + n)), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  private static void alarmas(Context c, TreeMap<Long, Boolean> horas, long ahora) {
    boolean despertador = despertador(c);
    String firma = horas + "|" + despertador + "|" + ahora / (6 * HORA);
    if (firma.equals(puestas)) return;
    AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
    am.cancel(PendingIntent.getBroadcast(c, 0, new Intent(c, Receptor.class).setAction(TOCA), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)); // la única que ponía la versión anterior
    int n = 0, antes = caja(c).getInt("alarmas", 0);
    for (Map.Entry<Long, Boolean> e : horas.entrySet()) {
      if (n >= MAX) break;
      long t = e.getKey();
      PendingIntent p = toque(c, n++);
      try {
        if (despertador && e.getValue() && t - ahora < 30 * HORA) am.setAlarmClock(new AlarmManager.AlarmClockInfo(t, abrir(c, "despertador", "#/salud")), p);
        else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p);
      } catch (SecurityException x) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, p); }
    }
    for (int i = n; i < antes; i++) am.cancel(toque(c, i));
    caja(c).edit().putInt("alarmas", n).apply();
    puestas = firma;
  }

  static boolean despertador(Context c) { return caja(c).getBoolean("despertador", true); }
  static synchronized void despertador(Context c, boolean si) { caja(c).edit().putBoolean("despertador", si).apply(); repasar(c, LISTA); }

  // Dos canales: así la medicación puede tener su propio sonido en los ajustes del móvil
  private static String canal(Context c, boolean salud) {
    NotificationChannel ch = new NotificationChannel(salud ? SALUD : CANAL, salud ? "Medicación y salud" : "Recordatorios", 4);
    ch.setDescription(salud ? "Tomas, recogidas y revisiones" : "Lo que has pedido que te recuerde");
    ch.enableVibration(true);
    ch.setVibrationPattern(salud ? new long[] { 0, 250, 120, 250, 120, 250 } : new long[] { 0, 120, 60, 120 });
    try { NotificationManager.class.getMethod("createNotificationChannel", NotificationChannel.class).invoke(gestor(c), ch); } catch (Exception e) { android.util.Log.w("Avisos", e); }
    return salud ? SALUD : CANAL;
  }
  private static int importancia(Context c, String canal) {
    try { Object ch = NotificationManager.class.getMethod("getNotificationChannel", String.class).invoke(gestor(c), canal); return (Integer) ch.getClass().getMethod("getImportance").invoke(ch); } catch (Exception e) { return -1; }
  }

  // ---- Cómo trata este móvil a la app. Lo enseña «Que los avisos suenen» ----
  static synchronized String estado(Context c) {
    long ahora = System.currentTimeMillis();
    JSONObject o = new JSONObject();
    canal(c, true); canal(c, false);
    try {
      o.put("permiso", permitidos(c)).put("canal", Math.min(importancia(c, CANAL), importancia(c, SALUD)));
      o.put("bateria", ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(c.getPackageName()));
      o.put("frenada", si(c.getSystemService(Context.ACTIVITY_SERVICE), ActivityManager.class, "isBackgroundRestricted", false));
      o.put("exactas", si(c.getSystemService(Context.ALARM_SERVICE), AlarmManager.class, "canScheduleExactAlarms", true));
      o.put("marca", (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.ROOT)).put("inicio", inicio(c));
      o.put("despertador", despertador(c)).put("puestas", caja(c).getInt("alarmas", 0)).put("tarde", tardes(c, ahora).length()).put("ultimo", caja(c).getLong("ultimo", 0));
    } catch (JSONException e) { return "{}"; }
    return o.toString();
  }
  private static boolean si(Object x, Class<?> t, String que, boolean siNo) { try { return (Boolean) t.getMethod(que).invoke(x); } catch (Exception e) { return siNo; } }
  // El «Inicio automático» de Xiaomi (permiso 10008). 1, puesto; 0, sin poner; -1, no se puede saber
  private static int inicio(Context c) {
    if (!Build.MANUFACTURER.equalsIgnoreCase("xiaomi")) return -1;
    try { return (Integer) AppOpsManager.class.getMethod("checkOpNoThrow", int.class, int.class, String.class).invoke(c.getSystemService(Context.APP_OPS_SERVICE), 10008, android.os.Process.myUid(), c.getPackageName()) == 0 ? 1 : 0; } catch (Exception e) { return -1; }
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
    repasar(c, LISTA);
  }
  static void cerrar(Context c, String k) { gestor(c).cancel(k, 1); }
}
