package dev.oxreplay.replay;

public final class InterpolationEngine {
    public record PoseSample(double t, double x, double y, double z, float yaw, float pitch, long timeOfDay) {}

    public static float wrapAngleDelta(float from, float to) {
        float diff = (to - from) % 360.0f;
        if (diff > 180.0f) diff -= 360.0f;
        if (diff < -180.0f) diff += 360.0f;
        return diff;
    }

    public static double catmullRom(double p0, double p1, double p2, double p3, double u) {
        double u2 = u * u;
        double u3 = u2 * u;
        return 0.5 * ((2 * p1) + (-p0 + p2) * u
                + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2
                + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
    }

    public static PoseSample interpolate(PoseSample s0, PoseSample s1, PoseSample s2, PoseSample s3, double u) {
        double x = catmullRom(s0.x, s1.x, s2.x, s3.x, u);
        double y = catmullRom(s0.y, s1.y, s2.y, s3.y, u);
        double z = catmullRom(s0.z, s1.z, s2.z, s3.z, u);
        float smoothU = (float) (u * u * (3 - 2 * u));
        float yaw = s1.yaw + wrapAngleDelta(s1.yaw, s2.yaw) * smoothU;
        float pitch = s1.pitch + wrapAngleDelta(s1.pitch, s2.pitch) * smoothU;
        long tod = Math.round(s1.timeOfDay + (s2.timeOfDay - s1.timeOfDay) * u);
        return new PoseSample(s1.t + (s2.t - s1.t) * u, x, y, z, yaw, pitch, tod);
    }
}
