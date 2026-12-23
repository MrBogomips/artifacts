## ADDED Requirements

### Requirement: One marketplace
The plugin SHALL be named `artifacts` and the repository SHALL NOT publish a marketplace manifest of its own, so that a user never sees the plugin twice.

#### Scenario: Marketplace manifest present
- **WHEN** the repository contains `.claude-plugin/marketplace.json`
- **THEN** the structural tests fail and name the file

## REMOVED Requirements

### Requirement: Single-plugin marketplace
**Reason**: the plugin is listed in the `mrbogomips` marketplace only.
**Migration**: none; the plugin was not in use.

### Requirement: Versions stay in sync
**Reason**: `plugin.json` is the only manifest left.
**Migration**: none.
