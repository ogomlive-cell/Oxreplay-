package dev.oxreplay.camera;

public final class CameraController {
    public enum Perspective { FIRST_PERSON, THIRD_PERSON, FRONT_VIEW, FREE, SPECTATOR }

    private Perspective perspective = Perspective.THIRD_PERSON;
    private float fov = 75.0f;
    private float speed = 1.0f;
    private float sensitivity = 1.0f;
    private boolean smoothMovement = true;

    public Perspective getPerspective() { return perspective; }
    public void setPerspective(Perspective p) { this.perspective = p; }
    public float getFov() { return fov; }
    public void setFov(float fov) { this.fov = Math.max(40.0f, Math.min(110.0f, fov)); }
    public float getSpeed() { return speed; }
    public void setSpeed(float speed) { this.speed = Math.max(0.2f, Math.min(4.0f, speed)); }
    public float getSensitivity() { return sensitivity; }
    public void setSensitivity(float s) { this.sensitivity = Math.max(0.2f, Math.min(3.0f, s)); }
    public boolean isSmoothMovement() { return smoothMovement; }
    public void setSmoothMovement(boolean smooth) { this.smoothMovement = smooth; }
}
