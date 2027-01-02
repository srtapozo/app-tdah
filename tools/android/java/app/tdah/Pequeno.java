package app.tdah;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

// El widget de dos botones: apuntar y Rescate. Lo pinta Widget.java
public class Pequeno extends AppWidgetProvider {
  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { Avisos.repasar(c, Avisos.RONDA); Widget.pintar(c); }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { Widget.pintar(c); }
}
