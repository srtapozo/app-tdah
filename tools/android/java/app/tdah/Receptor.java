package app.tdah;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

// Suena una alarma, se enciende el móvil, cambia la hora o se toca un botón del widget
public class Receptor extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = String.valueOf(i.getAction());
    if (a.equals(Widget.HECHO)) { Widget.marcar(c, i.getStringExtra("k")); return; }
    if (a.equals(Widget.DESHACER)) { Widget.deshacer(c, i.getStringExtra("k")); return; }
    if (!a.equals(Widget.MIRAR)) { Avisos.repasar(c, a.equals("app.tdah.TOCA") ? Avisos.ALARMA : Avisos.ARRANQUE); Ronda.poner(c); }
    Widget.pintar(c);
  }
}
