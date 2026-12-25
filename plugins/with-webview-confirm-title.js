const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MARKER = "BIDEX_FLUTTERWAVE_CONFIRM_WITHOUT_URL_TITLE_V2";

module.exports = function withWebViewConfirmTitle(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const sourcePath = path.resolve(
        config.modRequest.platformProjectRoot,
        "../node_modules/react-native-webview/android/src/main/java/com/reactnativecommunity/webview/RNCWebChromeClient.java"
      );

      if (!fs.existsSync(sourcePath)) {
        throw new Error("BIDEX: Could not find react-native-webview RNCWebChromeClient.java");
      }

      let source = fs.readFileSync(sourcePath, "utf8");
      if (!source.includes(MARKER)) {
        source = source.replace(
          "import android.Manifest;",
          "import android.Manifest;\nimport android.app.AlertDialog;\nimport android.webkit.JsResult;"
        );

        const method = `
    // BIDEX_FLUTTERWAVE_CONFIRM_WITHOUT_URL_TITLE_V2
    private boolean isBidexFlutterwaveCheckout(WebView view, String url) {
        String callbackUrl = url == null ? "" : url.toLowerCase();
        String currentUrl = view == null || view.getUrl() == null ? "" : view.getUrl().toLowerCase();
        return callbackUrl.contains("flutterwave.com") || currentUrl.contains("flutterwave.com");
    }

    @Override
    public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
        if (isBidexFlutterwaveCheckout(view, url)) {
            new AlertDialog.Builder(view.getContext())
                .setTitle((CharSequence) null)
                .setMessage(message)
                .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
                .setOnCancelListener(dialog -> result.cancel())
                .show();
            return true;
        }
        return super.onJsAlert(view, url, message, result);
    }

    @Override
    public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
        if (isBidexFlutterwaveCheckout(view, url)) {
            new AlertDialog.Builder(view.getContext())
                .setTitle((CharSequence) null)
                .setMessage(message)
                .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
                .setNegativeButton(android.R.string.cancel, (dialog, which) -> result.cancel())
                .setOnCancelListener(dialog -> result.cancel())
                .show();
            return true;
        }
        return super.onJsConfirm(view, url, message, result);
    }

`;
        const closingBrace = source.lastIndexOf("}");
        if (closingBrace < 0) throw new Error("BIDEX: Could not patch RNCWebChromeClient.java");
        source = source.slice(0, closingBrace) + method + source.slice(closingBrace);
        fs.writeFileSync(sourcePath, source, "utf8");
      }

      return config;
    },
  ]);
};
