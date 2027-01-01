package app.tdah;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

// Suena la alarma, se enciende el móvil o cambia la hora: se enseña lo que toca y se pone la alarma siguiente
public class Receptor extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) { Avisos.repasar(c); }
}
