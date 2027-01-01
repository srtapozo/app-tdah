package app.tdah;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

// Qué enseña el widget en cada momento. Solo cuentas, sin nada de Android: se prueba en un ordenador.
// La app deja lo de siete días (src/js/40b_widget.js). Cada cosa: d (día), at y fin (ms; 0 si no tiene hora), h (hora escrita), t (título),
// k (clave para marcarla; si falta, no se marca desde aquí), m (avisos que se callan al marcarla), b (botón), s (1 si es de salud), u (pantalla)
final class Toca {
  static final long MIN = 60000L;
  String cabeza, titulo, luego = "", clave = "", boton = "", ir = "#/hoy";
  JSONObject cosa;
  long cambia = Long.MAX_VALUE; // cuándo hay que volver a mirar

  static String dia(long t) { return new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date(t)); }

  private static double hora(long t) { String[] p = new SimpleDateFormat("HH:mm", Locale.ROOT).format(new Date(t)).split(":"); return Integer.parseInt(p[0]) + Integer.parseInt(p[1]) / 60.0; }

  private static String conHora(JSONObject x) { String h = x.optString("h"), t = x.optString("t"); return t.contains(h) ? t : h + " " + t; }

  static boolean hecha(JSONArray hechos, String k) {
    for (int i = 0; i < hechos.length(); i++) { JSONObject x = hechos.optJSONObject(i); if (x != null && k.equals(x.optString("k"))) return true; }
    return false;
  }
  // true si ese aviso es de algo ya marcado en el widget
  static boolean callado(JSONArray hechos, String aviso) {
    for (int i = 0; i < hechos.length(); i++) {
      JSONArray m = hechos.optJSONObject(i) == null ? null : hechos.optJSONObject(i).optJSONArray("m");
      for (int j = 0; m != null && j < m.length(); j++) if (!m.optString(j).isEmpty() && aviso.startsWith(m.optString(j))) return true;
    }
    return false;
  }

  private void mira(long ahora, long t) { if (t > ahora && t < cambia) cambia = t; }

  static Toca elegir(JSONObject datos, JSONArray hechos, long ahora) {
    Toca r = new Toca();
    String hoy = dia(ahora);
    List<JSONObject> l = new ArrayList<>();
    JSONArray todo = datos.optJSONArray("cosas");
    boolean sabe = false; // si la app lleva más de una semana sin abrirse, no sabe qué hay hoy
    for (int i = 0; todo != null && i < todo.length(); i++) {
      JSONObject x = todo.optJSONObject(i);
      if (x == null) continue;
      // Lo de hoy, y la toma de anoche que aún está a tiempo
      long p = x.optLong("at");
      if (!hoy.equals(x.optString("d")) && !(x.optInt("s") == 1 && p > 0 && ahora >= p && ahora <= p + 120 * MIN)) continue;
      String k = x.optString("k");
      if (k.isEmpty() || !hecha(hechos, k)) l.add(x);
    }
    JSONObject dias = datos.optJSONObject("dias");
    if (dias != null) sabe = dias.has(hoy);

    JSONObject ya = null, salud = null, sin = null, viene = null, paso = null;
    for (JSONObject x : l) {
      long at = x.optLong("at");
      if (at == 0) { if (sin == null) sin = x; continue; }
      // Lo que se puede marcar sigue a la vista dos horas; lo demás, hasta que acaba
      boolean marca = !x.optString("k").isEmpty();
      long desde = at - 30 * MIN, hasta = Math.max(Math.max(x.optLong("fin"), at + 30 * MIN), marca ? at + 120 * MIN : 0);
      r.mira(ahora, desde); r.mira(ahora, at - 10 * MIN); r.mira(ahora, at + MIN); r.mira(ahora, hasta + MIN);
      if (ahora >= desde && ahora <= hasta) {
        if (ya == null || at < ya.optLong("at")) ya = x;
        // Una toma que ya es la hora va por delante de una clase o una reunión
        if (x.optInt("s") == 1 && ahora >= at - 10 * MIN && (salud == null || at < salud.optLong("at"))) salud = x;
      } else if (at > ahora) { if (viene == null || at < viene.optLong("at")) viene = x; }
      else if (marca && paso == null) paso = x;
    }
    // Fuera del horario del día, o con el día terminado, solo sale lo que tiene hora: de noche no se empuja a hacer tareas
    double h = hora(ahora), ini = datos.optDouble("ini", 0), fin = datos.optDouble("fin", 24);
    boolean fuera = fin > ini && (h < ini || h >= fin), cerrado = hoy.equals(datos.optString("acabado"));
    for (double b : new double[] { ini, fin }) if (b > h) r.mira(ahora, ahora + (long) ((b - h) * 60 * MIN));
    boolean calma = cerrado || fuera;
    if (calma) { sin = null; paso = null; if (cerrado || h >= fin) viene = null; }
    // Por la mañana, iniciar el día; por la noche, terminarlo. Solo una toma a su hora va por delante. La app dice desde qué hora (-1: no se quiere)
    double abre = datos.optDouble("abre", -1), cierra = datos.optDouble("cierra", -1);
    for (double b : new double[] { abre, abre < 0 ? -1 : abre + 5, cierra }) if (b > h && b < 24) r.mira(ahora, ahora + (long) ((b - h) * 60 * MIN));
    boolean termina = sabe && !cerrado && cierra >= 0 && h >= cierra, empieza = sabe && !cerrado && !termina && abre >= 0 && h >= abre && h < abre + 5 && !hoy.equals(datos.optString("empezado"));
    if (salud == null && (empieza || termina)) {
      r.cabeza = empieza ? "BUENOS DÍAS" : "BUENAS NOCHES";
      r.titulo = empieza ? "¿Empezamos el día?" : "¿Qué tal ha ido el día?";
      r.boton = empieza ? "Iniciar día" : "Terminar día";
      r.ir = empieza ? "#/hoy?dia=iniciar" : "#/hoy?dia=terminar";
      JSONObject y = ya != null ? ya : viene;
      r.luego = y != null ? (ya != null ? "Ahora · " : "Después · ") + conHora(y) : empieza ? "" : "Y luego, a descansar.";
      return r;
    }
    JSONObject x = salud != null ? salud : ya;
    if (x != null) r.cabeza = "AHORA TOCA · " + x.optString("h");
    else if (sin != null) { x = sin; r.cabeza = "AHORA TOCA"; }
    else if (viene != null) { x = viene; r.cabeza = "LO SIGUIENTE · " + x.optString("h"); }
    else if (paso != null) { x = paso; r.cabeza = "CUANDO PUEDAS"; }
    if (x == null) {
      r.cabeza = sabe ? "HOY" : "BRAINHOUSE";
      r.titulo = !sabe ? "Ábreme un momento y me pongo al día" : calma ? "A descansar" : "Nada más por hoy";
      if (sabe) r.luego = calma ? "Lo demás puede esperar." : "Puedes descansar.";
      return r;
    }
    r.cosa = x; r.titulo = x.optString("t"); r.clave = x.optString("k"); r.boton = r.clave.isEmpty() ? "Ver" : x.optString("b", "Hecho"); r.ir = x.optString("u", "#/hoy");
    JSONObject sig = null;
    for (JSONObject y : l) if (y != x && y.optLong("at") > ahora && (sig == null || y.optLong("at") < sig.optLong("at"))) sig = y;
    if (sig != null) r.luego = "Después · " + conHora(sig);
    return r;
  }

  // Aspecto de ahora: {c: colores, i: nombre del dibujo, x: por dónde se recorta, serif, cuadro, arriba}. También dice cuándo cambia
  static JSONObject aspecto(JSONObject datos, long ahora, Toca r) {
    JSONObject dias = datos.optJSONObject("dias"), todos = datos.optJSONObject("aspectos");
    String cual = dias == null ? "" : dias.optString(dia(ahora), datos.optString("ultimo"));
    JSONObject a = todos == null ? null : todos.optJSONObject(cual);
    if (a == null) return null;
    double h = hora(ahora);
    JSONArray t = a.optJSONArray("horas");
    JSONObject v = null;
    for (int i = 0; t != null && i < t.length(); i++) {
      JSONObject x = t.optJSONObject(i);
      if (x == null) continue;
      if (x.optDouble("h") <= h) v = x; else { r.mira(ahora, ahora + (long) ((x.optDouble("h") - h) * 60 * MIN) + 2 * MIN); break; }
    }
    r.mira(ahora, ahora + (long) ((24 - h) * 60 * MIN) + MIN); // y al empezar el día siguiente
    return v;
  }
}
