package app.tdah;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

// Cada cuarto de hora, más o menos: si alguna alarma no ha sonado, el aviso sale ahora, y vuelve a poner las que falten
public class Ronda extends JobService {
  private static final int ID = 7;

  @Override public boolean onStartJob(JobParameters p) { Avisos.repasar(this, Avisos.RONDA); Widget.pintar(this); return false; }
  @Override public boolean onStopJob(JobParameters p) { return false; }

  static void poner(Context c) {
    try {
      JobScheduler j = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
      for (JobInfo x : j.getAllPendingJobs()) if (x.getId() == ID) return;
      j.schedule(new JobInfo.Builder(ID, new ComponentName(c, Ronda.class)).setPeriodic(15 * 60000L).setPersisted(true).build());
    } catch (RuntimeException e) { android.util.Log.w("Ronda", e); }
  }
}
