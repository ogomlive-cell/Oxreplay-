package dev.oxreplay.replay;

public final class ReplayTimeline {
    private final double durationSec;
    private double currentTimeSec;
    private double speed = 1.0;
    private boolean playing = true;

    public ReplayTimeline(double durationSec) {
        this.durationSec = Math.max(0.1, durationSec);
    }

    public void advance(double dtSec) {
        if (!playing) return;
        currentTimeSec += dtSec * speed;
        if (currentTimeSec > durationSec) currentTimeSec = durationSec;
    }

    public void seek(double sec) { currentTimeSec = Math.max(0, Math.min(durationSec, sec)); }
    public void setSpeed(double s) { this.speed = Math.max(0.1, Math.min(4.0, s)); }
    public void togglePlay() { this.playing = !this.playing; }
    public boolean isPlaying() { return playing; }
    public double getCurrentTimeSec() { return currentTimeSec; }
    public double getDurationSec() { return durationSec; }
}
