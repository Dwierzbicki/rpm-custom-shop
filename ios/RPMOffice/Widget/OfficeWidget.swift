import ActivityKit
import SwiftUI
import WidgetKit

@main
struct OfficeWidgetBundle: WidgetBundle {
    var body: some Widget {
        OfficeLiveWidget()
    }
}

struct OfficeLiveWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: OfficeActivity.self) { context in
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Label("RPM OFFICE", systemImage: "wrench.and.screwdriver")
                        .font(.headline)
                        .foregroundStyle(.red)
                    Spacer()
                    Text("Przypięte zlecenie").font(.caption)
                }
                Text(context.isStale ? "Otwórz Office, aby odświeżyć" : context.state.status)
                    .font(.headline)
                if !context.state.due.isEmpty && !context.isStale {
                    Text("Termin: " + context.state.due).font(.caption)
                }
                Text("Podgląd z ostatniego przypięcia").font(.caption2).foregroundStyle(.secondary)
            }
            .padding()
            .activityBackgroundTint(Color.black)
            .activitySystemActionForegroundColor(.white)
            .foregroundStyle(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: "wrench.and.screwdriver").foregroundStyle(.red)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text("RPM").font(.caption.bold()).foregroundStyle(.red)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(context.isStale ? "Otwórz Office, aby odświeżyć" : context.state.status)
                            .font(.headline)
                        if !context.isStale && !context.state.due.isEmpty {
                            Text("Termin: " + context.state.due).font(.caption)
                        }
                        Text("Przypięte zlecenie").font(.caption2).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            } compactLeading: {
                Image(systemName: "wrench.and.screwdriver").foregroundStyle(.red)
            } compactTrailing: {
                Image(systemName: context.isStale ? "arrow.clockwise" : "pin.fill")
            } minimal: {
                Image(systemName: "wrench.and.screwdriver").foregroundStyle(.red)
            }
            .keylineTint(.red)
        }
    }
}
