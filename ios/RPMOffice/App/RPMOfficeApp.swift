import SwiftUI
import WebKit
import ActivityKit
import UIKit

@main
struct RPMOfficeApp: App {
    var body: some Scene {
        WindowGroup {
            OfficeWebView()
                .preferredColorScheme(.dark)
        }
    }
}

struct OfficeWebView: UIViewRepresentable {
    private static let home = URL(string: "https://rpmcustom.pl/admin/office")!

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.add(context.coordinator, name: "rpmOfficeActivity")
        config.userContentController.addUserScript(WKUserScript(source: "document.documentElement.dataset.rpmNative = \"1\";", injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = UIColor(red: 0.13, green: 0.16, blue: 0.21, alpha: 1)
        view.scrollView.backgroundColor = view.backgroundColor
        view.load(URLRequest(url: Self.home))
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "rpmOfficeActivity")
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        private let statuses: Set<String> = ["Nowe zapytanie", "Do wyceny", "Oczekuje na decyzję", "Oczekuje na zaliczkę", "Zaplanowane", "W trakcie", "Oczekuje na części", "Gotowe do odbioru"]
        private func trusted(_ url: URL?) -> Bool {
            guard let url else { return false }
            return url.scheme == "https" && url.host == "rpmcustom.pl" && (url.port == nil || url.port == 443)
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if trusted(url), action.targetFrame != nil {
                decisionHandler(.allow)
            } else {
                decisionHandler(.cancel)
                if action.navigationType == .linkActivated && ["https", "http", "tel", "mailto"].contains(url.scheme ?? "") {
                    UIApplication.shared.open(url)
                }
            }
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url, ["https", "http", "tel", "mailto"].contains(url.scheme ?? "") {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            if let path = webView.url?.path, ["/admin/login", "/site-access"].contains(path) {
                Task { @MainActor in
                    for activity in Activity<OfficeActivity>.activities {
                        await activity.end(nil, dismissalPolicy: .immediate)
                    }
                }
            }
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            guard trusted(frame.request.url), let controller = presenter() else { completionHandler(); return }
            let alert = UIAlertController(title: "RPM OFFICE", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
            controller.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            guard trusted(frame.request.url), let controller = presenter() else { completionHandler(false); return }
            let alert = UIAlertController(title: "RPM OFFICE", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Anuluj", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
            controller.present(alert, animated: true)
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "rpmOfficeActivity", message.frameInfo.isMainFrame,
                  trusted(message.frameInfo.request.url),
                  message.frameInfo.request.url?.path == "/admin/office",
                  let data = message.body as? [String: Any],
                  let action = data["action"] as? String else { return }
            if action == "end" {
                Task { @MainActor in
                    for activity in Activity<OfficeActivity>.activities {
                        await activity.end(nil, dismissalPolicy: .immediate)
                    }
                    alert("Zakończono podgląd", "Dynamic Island została wyczyszczona.")
                }
                return
            }
            guard action == "pin", let status = data["status"] as? String, statuses.contains(status) else { return }
            let candidate = data["due"] as? String ?? ""
            let due = candidate.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil ? candidate : ""
            Task { @MainActor in
                guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                    alert("Live Activities wyłączone", "Włącz aktywności na żywo w ustawieniach iPhone’a.")
                    return
                }
                let state = OfficeActivity.ContentState(status: status, due: due)
                let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(30 * 60))
                do {
                    if let existing = Activity<OfficeActivity>.activities.first {
                        await existing.update(content)
                    } else {
                        _ = try Activity<OfficeActivity>.request(attributes: OfficeActivity(label: "RPM OFFICE"), content: content, pushType: nil)
                    }
                    alert("Przypięto", "Na wyspie zobaczysz status bez danych klienta. Podgląd nie aktualizuje się w tle.")
                } catch {
                    alert("Nie udało się przypiąć", "Sprawdź ustawienia aktywności na żywo.")
                }
            }
        }

        @MainActor private func presenter() -> UIViewController? {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            guard var controller = scenes.flatMap({ $0.windows }).first(where: { $0.isKeyWindow })?.rootViewController else { return nil }
            while let next = controller.presentedViewController { controller = next }
            return controller
        }

        @MainActor private func alert(_ title: String, _ text: String) {
            guard let controller = presenter() else { return }
            let alert = UIAlertController(title: title, message: text, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default))
            controller.present(alert, animated: true)
        }
    }
}
