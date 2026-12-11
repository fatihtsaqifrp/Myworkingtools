package id.fatihtsaqif.workingtools;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.text.TextUtils;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.ImageButton;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;

public final class MainActivity extends Activity {
    private static final Uri HOME = Uri.parse("https://fatihworkingtools.onrender.com");
    private static final String SITE = HOME.toString();
    private static final int CHOOSE_FILE = 1;
    private static final int SAVE_FILE = 2;
    private static final int CAPTURE = 3;
    private static final long MAX_EXPORT_BYTES = 128L * 1024 * 1024;
    private WebView web;
    private ProgressBar progress;
    private TextView error;
    private ValueCallback<Uri[]> fileChooser;
    private PermissionRequest captureRequest;
    private File exportFile;
    private OutputStream exportStream;
    private long exportBytes;
    private File pendingSave;

    @Override public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        getWindow().setStatusBarColor(Color.WHITE);
        getWindow().setNavigationBarColor(Color.WHITE);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(Color.WHITE);
        if (Build.VERSION.SDK_INT >= 30) {
            layout.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets insets = windowInsets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                return WindowInsets.CONSUMED;
            });
            if (Build.VERSION.SDK_INT < 35) getWindow().setDecorFitsSystemWindows(false);
        }
        layout.addView(createToolbar());
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        layout.addView(progress);
        error = new TextView(this);
        error.setText(R.string.load_error);
        error.setPadding(dp(16), dp(8), dp(16), dp(8));
        error.setVisibility(View.GONE);
        layout.addView(error);
        web = new WebView(this);
        configure(web, false);
        layout.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layout);
        if (savedState == null || web.restoreState(savedState) == null) web.loadUrl(SITE);
    }

    private LinearLayout createToolbar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(16), 0, dp(4), 0);
        bar.setMinimumHeight(dp(48));

        TextView title = new TextView(this);
        title.setText(R.string.app_name);
        title.setTextSize(16);
        title.setTextColor(Color.rgb(30, 41, 59));
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        title.setSingleLine();
        title.setEllipsize(TextUtils.TruncateAt.END);
        bar.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        ImageButton more = new ImageButton(this);
        more.setImageResource(R.drawable.ic_more);
        more.setContentDescription(getString(R.string.more_actions));
        TypedValue background = new TypedValue();
        getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, background, true);
        more.setBackgroundResource(background.resourceId);
        more.setOnClickListener(view -> {
            PopupMenu menu = new PopupMenu(this, more);
            menu.getMenu().add(R.string.home).setOnMenuItemClickListener(item -> {
                web.loadUrl(SITE);
                return true;
            });
            menu.getMenu().add(R.string.reload).setOnMenuItemClickListener(item -> {
                web.reload();
                return true;
            });
            menu.show();
        });
        bar.addView(more, new LinearLayout.LayoutParams(dp(48), dp(48)));
        return bar;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private static boolean isSite(Uri url) {
        return "https".equals(url.getScheme()) && HOME.getHost().equals(url.getHost())
            && (url.getPort() == -1 || url.getPort() == 443) && url.getUserInfo() == null;
    }

    private static void copy(InputStream from, OutputStream to) throws IOException {
        byte[] buffer = new byte[32768];
        int count;
        while ((count = from.read(buffer)) != -1) to.write(buffer, 0, count);
    }

    private static String capturePermission(String resource) {
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) return Manifest.permission.CAMERA;
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) return Manifest.permission.RECORD_AUDIO;
        return null;
    }

    private void finishCaptureRequest(PermissionRequest request) {
        List<String> allowed = new ArrayList<>();
        for (String resource : request.getResources()) {
            String permission = capturePermission(resource);
            if (permission != null && checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
                allowed.add(resource);
            }
        }
        if (allowed.isEmpty()) request.deny();
        else request.grant(allowed.toArray(new String[0]));
    }

    private void configure(WebView view, boolean popup) {
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setSupportMultipleWindows(!popup);
        view.getSettings().setAllowFileAccess(false);
        view.getSettings().setAllowContentAccess(false);
        view.getSettings().setMediaPlaybackRequiresUserGesture(true);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView source, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!request.isForMainFrame() || isSite(url) || "about:blank".equals(url.toString())) return false;
                if (popup && "blob".equals(url.getScheme())) {
                    saveBrowserFile(url.toString(), "WorkingTools.pdf");
                    return true;
                }
                if (request.hasGesture() || popup) openExternal(url);
                return true;
            }

            @Override public void onPageStarted(WebView source, String url, android.graphics.Bitmap icon) {
                if (!popup) {
                    clearExport();
                    error.setVisibility(View.GONE);
                }
            }

            @Override public void onReceivedError(WebView source, WebResourceRequest request, WebResourceError failure) {
                if (!popup && request.isForMainFrame()) error.setVisibility(View.VISIBLE);
            }

            @Override public void onReceivedHttpError(WebView source, WebResourceRequest request, WebResourceResponse response) {
                if (!popup && request.isForMainFrame() && response.getStatusCode() >= 500) error.setVisibility(View.VISIBLE);
            }
        });

        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView source, int percent) {
                if (popup) return;
                progress.setProgress(percent);
                progress.setVisibility(percent < 100 ? View.VISIBLE : View.GONE);
            }

            @Override public boolean onShowFileChooser(WebView source, ValueCallback<Uri[]> result, FileChooserParams options) {
                if (source.getUrl() == null || !isSite(Uri.parse(source.getUrl()))) return false;
                if (fileChooser != null) fileChooser.onReceiveValue(null);
                fileChooser = result;
                try {
                    startActivityForResult(options.createIntent(), CHOOSE_FILE);
                } catch (ActivityNotFoundException failure) {
                    fileChooser = null;
                    result.onReceiveValue(null);
                }
                return true;
            }

            @Override public boolean onCreateWindow(WebView source, boolean isDialog, boolean userGesture, Message result) {
                if (!userGesture) return false;
                WebView child = new WebView(MainActivity.this);
                configure(child, true);
                Dialog dialog = new Dialog(MainActivity.this);
                LinearLayout container = new LinearLayout(MainActivity.this);
                container.setOrientation(LinearLayout.VERTICAL);
                Button close = new Button(MainActivity.this);
                close.setText("Tutup");
                close.setOnClickListener(button -> dialog.dismiss());
                container.addView(close);
                container.addView(child, new LinearLayout.LayoutParams(-1, 0, 1));
                dialog.setContentView(container);
                dialog.setOnDismissListener(ignored -> {
                    container.removeView(child);
                    child.destroy();
                });
                dialog.show();
                dialog.getWindow().setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
                ((WebView.WebViewTransport) result.obj).setWebView(child);
                result.sendToTarget();
                return true;
            }

            @Override public void onPermissionRequest(PermissionRequest request) {
                if (!isSite(request.getOrigin()) || captureRequest != null) {
                    request.deny();
                    return;
                }
                List<String> missing = new ArrayList<>();
                for (String resource : request.getResources()) {
                    String permission = capturePermission(resource);
                    if (permission != null && checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) {
                        missing.add(permission);
                    }
                }
                if (missing.isEmpty()) {
                    finishCaptureRequest(request);
                } else {
                    captureRequest = request;
                    requestPermissions(missing.toArray(new String[0]), CAPTURE);
                }
            }

            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (captureRequest == request) captureRequest = null;
            }
        });

        if (!popup && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)
                && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            try (var script = getAssets().open("downloads.js")) {
                Set<String> origins = Collections.singleton(SITE);
                var data = new ByteArrayOutputStream();
                copy(script, data);
                WebViewCompat.addWebMessageListener(view, "FileExport", origins, (source, message, origin, mainFrame, reply) -> {
                    if (mainFrame && isSite(origin)
                            && message.getType() == androidx.webkit.WebMessageCompat.TYPE_STRING
                            && message.getData() != null) handleExport(message.getData());
                });
                WebViewCompat.addDocumentStartJavaScript(view, new String(data.toByteArray(), StandardCharsets.UTF_8), origins);
            } catch (IOException failure) {
                notifyUser("Ekspor file gagal disiapkan.");
            }
        }
        view.setDownloadListener((url, agent, disposition, type, length) -> {
            String name = URLUtil.guessFileName(url, disposition, type);
            Uri uri = Uri.parse(url);
            if (isSite(uri)) {
                DownloadManager.Request request = new DownloadManager.Request(uri)
                    .setTitle(name)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
                    .addRequestHeader("User-Agent", agent);
                String cookies = CookieManager.getInstance().getCookie(url);
                if (cookies != null) request.addRequestHeader("Cookie", cookies);
                try {
                    getSystemService(DownloadManager.class).enqueue(request);
                } catch (RuntimeException failure) {
                    notifyUser("Unduhan gagal dimulai.");
                }
            } else if ("blob".equals(uri.getScheme()) || "data".equals(uri.getScheme())) {
                saveBrowserFile(url, name);
            } else {
                openExternal(uri);
            }
        });
    }

    private void openExternal(Uri url) {
        if (!java.util.Arrays.asList("https", "http", "mailto", "tel").contains(url.getScheme() == null ? "" : url.getScheme())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, url));
        } catch (ActivityNotFoundException failure) {
            notifyUser("Tautan tidak bisa dibuka.");
        }
    }

    private void saveBrowserFile(String url, String name) {
        web.evaluateJavascript("window.saveWorkingToolsFile?.(" + JSONObject.quote(url) + ","
            + JSONObject.quote(name) + ")", null);
    }

    private void handleExport(String message) {
        try {
            if (message.startsWith("{")) {
                if (exportStream != null || pendingSave != null) return;
                String name = new JSONObject(message).getString("name").replaceAll("[\\\\/\\p{Cntrl}]", "_").trim();
                if (name.isEmpty() || name.equals(".") || name.equals("..")) name = "WorkingTools";
                if (name.length() > 120) name = name.substring(name.length() - 120);
                File folder = new File(getCacheDir(), "export");
                if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("export directory");
                exportFile = new File(folder, name);
                exportStream = new FileOutputStream(exportFile);
                exportBytes = 0;
            } else if (message.equals("?")) {
                clearExport();
                notifyUser("Ekspor gagal atau file melebihi 128 MB.");
            } else if (exportStream != null && message.startsWith("+") && message.length() < 45000) {
                byte[] bytes = Base64.decode(message.substring(1), Base64.DEFAULT);
                exportBytes += bytes.length;
                if (exportBytes > MAX_EXPORT_BYTES) throw new IOException("export size");
                exportStream.write(bytes);
            } else if (exportStream != null && message.equals("!")) {
                exportStream.close();
                exportStream = null;
                Intent destination = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mimeType(exportFile.getName())).putExtra(Intent.EXTRA_TITLE, exportFile.getName());
                startActivityForResult(destination, SAVE_FILE);
                pendingSave = exportFile;
                exportFile = null;
            }
        } catch (Exception failure) {
            clearExport();
            notifyUser("File tidak bisa diekspor.");
        }
    }

    private static String mimeType(String filename) {
        int dot = filename.lastIndexOf('.');
        String extension = dot >= 0 ? filename.substring(dot + 1).toLowerCase(java.util.Locale.ROOT) : "";
        String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
        return type == null ? "application/octet-stream" : type;
    }

    private void clearExport() {
        if (exportStream != null) {
            try { exportStream.close(); } catch (IOException ignored) { }
            exportStream = null;
        }
        if (exportFile != null) {
            exportFile.delete();
            exportFile = null;
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == CHOOSE_FILE && fileChooser != null) {
            ValueCallback<Uri[]> callback = fileChooser;
            fileChooser = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        } else if (request == SAVE_FILE && pendingSave != null) {
            File source = pendingSave;
            if (result == RESULT_OK && data != null && data.getData() != null) {
                Uri target = data.getData();
                new Thread(() -> {
                    String message = "File tersimpan.";
                    try (var input = new FileInputStream(source);
                         var output = getContentResolver().openOutputStream(target)) {
                        if (output == null) throw new IOException("destination");
                        copy(input, output);
                    } catch (IOException | SecurityException failure) {
                        message = "File tidak bisa disimpan.";
                    } finally {
                        source.delete();
                    }
                    String resultMessage = message;
                    runOnUiThread(() -> {
                        pendingSave = null;
                        notifyUser(resultMessage);
                    });
                }, "file-export").start();
            } else {
                pendingSave = null;
                source.delete();
            }
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != CAPTURE || captureRequest == null) return;
        PermissionRequest pending = captureRequest;
        captureRequest = null;
        finishCaptureRequest(pending);
    }

    private void notifyUser(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        clearExport();
        web.destroy();
        super.onDestroy();
    }
}
