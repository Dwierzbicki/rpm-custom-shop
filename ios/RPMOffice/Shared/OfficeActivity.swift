import ActivityKit
import Foundation

struct OfficeActivity: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        // Deliberately exclude names, contact details, titles, prices and IDs.
        var status: String
        var due: String
    }
    var label: String
}
