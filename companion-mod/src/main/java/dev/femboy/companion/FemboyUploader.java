package dev.femboy.companion;

import net.minecraft.client.MinecraftClient;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;

/**
 * Posts a new screenshot to the URL configured under Screenshot Uploader.
 * Empty URL means the absolute file path is copied to the clipboard instead.
 */
public final class FemboyUploader {
    private FemboyUploader() {}

    public static void upload(MinecraftClient client, Path file) {
        String endpoint = FemboySettings.optStr("screenshotuploader", "url").trim();

        if (endpoint.isEmpty()) {
            copy(client, file.toAbsolutePath().toString());
            return;
        }

        Thread thread = new Thread(() -> {
            try {
                String boundary = "----femboy" + System.nanoTime();
                byte[] body = multipart(boundary, file);

                HttpRequest request = HttpRequest.newBuilder(URI.create(endpoint))
                        .timeout(Duration.ofSeconds(30))
                        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                        .header("User-Agent", "FemboyClient/" + FemboySettings.VERSION)
                        .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                        .build();

                HttpResponse<String> response = HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(15))
                        .build()
                        .send(request, HttpResponse.BodyHandlers.ofString());

                String text = response.body() == null ? "" : response.body().trim();
                if (!text.isEmpty() && text.length() < 400) copy(client, text);
            } catch (Throwable ignored) {
            }
        }, "femboy-screenshot-upload");

        thread.setDaemon(true);
        thread.start();
    }

    private static byte[] multipart(String boundary, Path file) throws Exception {
        byte[] bytes = Files.readAllBytes(file);
        String safeName = file.getFileName().toString().replace("\"", "");

        byte[] head = ("--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"file\"; filename=\"" + safeName + "\"\r\n"
                + "Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.UTF_8);
        byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8);

        byte[] out = new byte[head.length + bytes.length + tail.length];
        System.arraycopy(head, 0, out, 0, head.length);
        System.arraycopy(bytes, 0, out, head.length, bytes.length);
        System.arraycopy(tail, 0, out, head.length + bytes.length, tail.length);
        return out;
    }

    private static void copy(MinecraftClient client, String value) {
        try {
            client.execute(() -> {
                try {
                    client.keyboard.setClipboard(value);
                } catch (Throwable ignored) {
                }
            });
        } catch (Throwable ignored) {
        }
    }
}
