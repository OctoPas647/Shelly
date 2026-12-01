package app.shelly;

import android.app.Activity;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Web requests made by the app itself (window.AndroidNet, app/js/17-net.js; docs/DECISIONS.md D9, D10):
 * your AI providers (Gemini, LM Studio / llama.cpp over Tailscale, Ollama, OpenRouter…) and your home server (WebDAV).
 * Done natively so a server does not need CORS headers and plain http:// inside your Tailscale network works.
 * Only the shell calls this; modules can never reach the internet (their content is escaped and has no scripts).
 *   request(id, method, url, headersJson, bodyBase64)  answers through window.__net(id, status, headersJson, bodyBase64, error)
 */
public class NetBridge {
    private final Activity activity;
    private final WebView web;
    private final ExecutorService pool = Executors.newFixedThreadPool(3);

    public NetBridge(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    private void reply(String id, int status, String headers, String body, String error) {
        final String code = "window.__net && window.__net(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(headers) + ","
            + JSONObject.quote(body == null ? "" : body) + "," + JSONObject.quote(error == null ? "" : error) + ")";
        activity.runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    @JavascriptInterface
    public void request(final String id, final String method, final String url, final String headersJson, final String bodyB64) {
        pool.execute(() -> {
            HttpURLConnection c = null;
            try {
                if (!url.startsWith("http://") && !url.startsWith("https://")) throw new Exception("only http and https");
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(180000); c.setInstanceFollowRedirects(true);
                String m = method == null ? "GET" : method.toUpperCase();
                if (m.equals("PROPFIND") || m.equals("MKCOL")) {
                    /* HttpURLConnection only knows the standard methods: WebDAV's go through the override header */
                    c.setRequestMethod("POST"); c.setRequestProperty("X-HTTP-Method-Override", m);
                    try { java.lang.reflect.Field f = HttpURLConnection.class.getDeclaredField("method"); f.setAccessible(true); f.set(c, m); } catch (Throwable ignored) { }
                } else c.setRequestMethod(m);
                JSONObject h = new JSONObject(headersJson == null || headersJson.isEmpty() ? "{}" : headersJson);
                for (Iterator<String> it = h.keys(); it.hasNext(); ) { String k = it.next(); c.setRequestProperty(k, h.getString(k)); }
                if (bodyB64 != null && !bodyB64.isEmpty()) {
                    byte[] body = Base64.decode(bodyB64, Base64.DEFAULT);
                    c.setDoOutput(true); c.setFixedLengthStreamingMode(body.length);
                    try (OutputStream o = c.getOutputStream()) { o.write(body); }
                }
                int status = c.getResponseCode();
                InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                if (in != null) { byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) out.write(buf, 0, n); in.close(); }
                JSONObject rh = new JSONObject();
                for (Map.Entry<String, List<String>> e : c.getHeaderFields().entrySet()) if (e.getKey() != null && !e.getValue().isEmpty()) rh.put(e.getKey().toLowerCase(), e.getValue().get(0));
                reply(id, status, rh.toString(), Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP), null);
            } catch (Throwable t) {
                reply(id, 0, "{}", null, t.getMessage() == null ? t.toString() : t.getMessage());
            } finally { if (c != null) c.disconnect(); }
        });
    }
}
