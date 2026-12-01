package app.shelly;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.IntentSender;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Google sign-in for Calendar, Drive and Sheets (window.AndroidAuth, app/js/43-google.js; docs/DECISIONS.md D15).
 * From BingO's bridge. Google does not allow its sign-in page inside a WebView, so the phone's own Google account and
 * consent screen are used (Identity AuthorizationClient). No password or Google account is stored by Shelly: the page
 * gets a short-lived access token for the scopes it asked for, and asks again when it expires.
 *   authorize(scopesJson)  answers through window.__googleAuthorized(ok, accessTokenOrError)
 * Needs an "Android" OAuth client in Google Cloud for this package and signing key (docs/GOOGLE.md).
 */
public class GoogleAuthBridge {
    static final int REQ_AUTHZ = 31;
    private final Activity activity;
    private final WebView web;

    public GoogleAuthBridge(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    private void reply(boolean ok, String value) {
        final String code = "window.__googleAuthorized && window.__googleAuthorized(" + ok + "," + JSONObject.quote(value == null ? "" : value) + ")";
        activity.runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    @JavascriptInterface
    public void authorize(final String scopesJson) {
        activity.runOnUiThread(() -> {
            try {
                JSONArray arr = new JSONArray(scopesJson);
                List<Scope> scopes = new ArrayList<>();
                for (int i = 0; i < arr.length(); i++) scopes.add(new Scope(arr.getString(i)));
                AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(scopes).build();
                Identity.getAuthorizationClient(activity).authorize(req)
                    .addOnSuccessListener(this::handle)
                    .addOnFailureListener(e -> reply(false, e.getMessage()));
            } catch (Throwable t) { reply(false, t.getMessage()); }
        });
    }

    private void handle(AuthorizationResult r) {
        if (r.hasResolution()) {
            PendingIntent pi = r.getPendingIntent();
            try { activity.startIntentSenderForResult(pi.getIntentSender(), REQ_AUTHZ, null, 0, 0, 0); }
            catch (IntentSender.SendIntentException e) { reply(false, e.getMessage()); }
            return;
        }
        reply(r.getAccessToken() != null, r.getAccessToken() != null ? r.getAccessToken() : "no token");
    }

    /** MainActivity passes the consent screen's answer here */
    public boolean onActivityResult(int req, int result, Intent data) {
        if (req != REQ_AUTHZ) return false;
        try {
            AuthorizationResult r = Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data);
            reply(r.getAccessToken() != null, r.getAccessToken() != null ? r.getAccessToken() : "denied");
        } catch (Exception e) { reply(false, "denied"); }
        return true;
    }
}
