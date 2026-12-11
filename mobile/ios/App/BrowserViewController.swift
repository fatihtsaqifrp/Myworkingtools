import UIKit
import WebKit

final class BrowserViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private static let site = URL(string: "https://fatihworkingtools.onrender.com")!
    private let web: WKWebView
    private let popup: Bool
    private let error = UILabel()
    private var downloads: [ObjectIdentifier: URL] = [:]

    init(configuration: WKWebViewConfiguration? = nil) {
        popup = configuration != nil
        let configuration = configuration ?? WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        web = WKWebView(frame: .zero, configuration: configuration)
        super.init(nibName: nil, bundle: nil)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
    }

    required init?(coder: NSCoder) {
        fatalError("Use init(configuration:)")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Fatih Working Tools"
        view.backgroundColor = .systemBackground
        var actions = [
            UIAction(title: "Muat ulang", image: UIImage(systemName: "arrow.clockwise")) { [weak self] _ in
                guard let self else { return }
                if self.web.url == nil { self.openHome() }
                else { self.web.reloadFromOrigin() }
            },
            UIAction(title: "Bagikan", image: UIImage(systemName: "square.and.arrow.up")) { [weak self] _ in
                guard let self, let url = self.web.url, Self.isSite(url) else { return }
                self.share(url)
            },
        ]
        if popup {
            navigationItem.leftBarButtonItem = button("xmark", "Tutup") { [weak self] in
                self?.dismiss(animated: true)
            }
        } else {
            navigationItem.leftBarButtonItem = button("chevron.backward", "Kembali") { [weak self] in
                self?.web.goBack()
            }
            actions.insert(UIAction(title: "Beranda", image: UIImage(systemName: "house")) { [weak self] _ in
                self?.openHome()
            }, at: 0)
        }
        let more = UIBarButtonItem(image: UIImage(systemName: "ellipsis.circle"), menu: UIMenu(children: actions))
        more.accessibilityLabel = "Tindakan lainnya"
        navigationItem.rightBarButtonItem = more

        error.text = "Halaman belum bisa dimuat. Periksa koneksi, lalu pilih Muat ulang."
        error.numberOfLines = 0
        error.textAlignment = .center
        error.isHidden = true
        let stack = UIStackView(arrangedSubviews: [error, web])
        stack.axis = .vertical
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            stack.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
        ])
        if !popup { openHome() }
    }

    private func button(_ icon: String, _ label: String, action: @escaping () -> Void) -> UIBarButtonItem {
        let button = UIBarButtonItem(
            image: UIImage(systemName: icon),
            primaryAction: UIAction(title: label) { _ in action() }
        )
        button.accessibilityLabel = label
        return button
    }

    private func openHome() {
        web.load(URLRequest(url: Self.site, cachePolicy: .reloadIgnoringLocalCacheData))
    }

    private static func isSite(_ url: URL) -> Bool {
        url.scheme == "https" && url.host == site.host && url.user == nil && (url.port == nil || url.port == 443)
    }

    private func openExternal(_ url: URL) {
        if let scheme = url.scheme, ["https", "http", "mailto", "tel"].contains(scheme) {
            UIApplication.shared.open(url)
        }
    }

    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.targetFrame?.isMainFrame == false {
            decisionHandler(.allow)
        } else if Self.isSite(url) || url.absoluteString == "about:blank" || url.scheme == "blob" || url.scheme == "data" {
            decisionHandler(action.shouldPerformDownload ? .download : .allow)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated || popup { openExternal(url) }
        }
    }

    func webView(
        _ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
        decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void
    ) {
        let http = response.response as? HTTPURLResponse
        if response.isForMainFrame, let http, http.statusCode >= 500 { error.isHidden = false }
        let disposition = http?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased()
        let attachment = disposition?.hasPrefix("attachment") == true
        if response.isForMainFrame && (attachment || !response.canShowMIMEType) {
            decisionHandler(.download)
        } else {
            decisionHandler(.allow)
        }
    }

    func webView(
        _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
        for action: WKNavigationAction, windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        guard Self.isSite(url) || url.absoluteString == "about:blank" || url.scheme == "blob" else {
            openExternal(url)
            return nil
        }
        guard presentedViewController == nil, !popup else { return nil }
        let controller = BrowserViewController(configuration: configuration)
        present(UINavigationController(rootViewController: controller), animated: true)
        return controller.web
    }

    func webViewDidClose(_ webView: WKWebView) {
        if popup { dismiss(animated: true) }
    }

    func webView(
        _ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        let trusted = origin.protocol == "https" && origin.host == Self.site.host && (origin.port == 0 || origin.port == 443)
        decisionHandler(trusted && frame.isMainFrame ? .prompt : .deny)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        error.isHidden = true
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError failure: Error) {
        if (failure as NSError).code != NSURLErrorCancelled { error.isHidden = false }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError failure: Error) {
        if (failure as NSError).code != NSURLErrorCancelled { error.isHidden = false }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(
        _ download: WKDownload, decideDestinationUsing response: URLResponse,
        suggestedFilename: String, completionHandler: @escaping (URL?) -> Void
    ) {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        var name = URL(fileURLWithPath: suggestedFilename).lastPathComponent
        if name.isEmpty || name == "." || name == ".." || name == "/" { name = "WorkingTools" }
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let file = folder.appendingPathComponent(name)
            downloads[ObjectIdentifier(download)] = file
            completionHandler(file)
        } catch {
            completionHandler(nil)
        }
    }

    func downloadDidFinish(_ download: WKDownload) {
        if let file = downloads.removeValue(forKey: ObjectIdentifier(download)) {
            share(file, removeAfterShare: true)
        }
    }

    func download(_ download: WKDownload, didFailWithError failure: Error, resumeData: Data?) {
        if let file = downloads.removeValue(forKey: ObjectIdentifier(download)) {
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        let alert = UIAlertController(title: "Unduhan gagal", message: "Coba unduh file lagi.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default))
        if presentedViewController == nil { present(alert, animated: true) }
    }

    private func share(_ url: URL, removeAfterShare: Bool = false) {
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if removeAfterShare {
            sheet.completionWithItemsHandler = { _, _, _, _ in
                try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
            }
        }
        var presenter: UIViewController = self
        while let next = presenter.presentedViewController, !next.isBeingDismissed { presenter = next }
        if let popover = sheet.popoverPresentationController, let anchor = presenter.view {
            popover.sourceView = anchor
            popover.sourceRect = CGRect(x: anchor.bounds.midX, y: anchor.safeAreaInsets.top, width: 1, height: 1)
        }
        presenter.present(sheet, animated: true)
    }
}
