package dev.oxreplay.export;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Direct MP4 encoder via FFmpeg stdin pipe.
 * Includes safe availability check so PojavLauncher devices without FFmpeg never crash.
 */
public final class VideoEncoder implements AutoCloseable {
    private Process process;
    private OutputStream stdin;

    public static boolean isFfmpegAvailable(String ffmpegPath) {
        try {
            Process p = new ProcessBuilder(ffmpegPath, "-version").redirectErrorStream(true).start();
            return p.waitFor() == 0;
        } catch (Exception e) {
            return false;
        }
    }

    public void start(String ffmpegPath, int width, int height, int fps, String codec, int bitrateMbps, Path outputMp4) throws IOException {
        Path parent = outputMp4.getParent();
        if (parent != null) Files.createDirectories(parent);

        List<String> cmd = new ArrayList<>();
        cmd.add(ffmpegPath);
        cmd.add("-y");
        cmd.add("-f"); cmd.add("rawvideo");
        cmd.add("-pix_fmt"); cmd.add("rgba");
        cmd.add("-s"); cmd.add(width + "x" + height);
        cmd.add("-r"); cmd.add(String.valueOf(fps));
        cmd.add("-i"); cmd.add("-");
        cmd.add("-c:v"); cmd.add("h265".equalsIgnoreCase(codec) ? "libx265" : "libx264");
        cmd.add("-pix_fmt"); cmd.add("yuv420p");
        cmd.add("-b:v"); cmd.add(bitrateMbps + "M");
        cmd.add("-movflags"); cmd.add("+faststart");
        cmd.add(outputMp4.toAbsolutePath().toString());

        process = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        stdin = process.getOutputStream();
    }

    public void writeRgbaFrame(byte[] rgbaBytes) throws IOException {
        if (stdin == null) throw new IOException("Encoder is not running");
        stdin.write(rgbaBytes);
    }

    public void cancel() {
        if (process != null) process.destroyForcibly();
    }

    @Override
    public void close() throws IOException {
        if (stdin != null) {
            stdin.flush();
            stdin.close();
        }
        if (process != null) {
            try { process.waitFor(); } catch (InterruptedException ignored) {}
        }
    }
}
