# Changelog

All notable changes to `megaman-mcp` are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Full release notes (auto-generated from commits) are available on
[GitHub Releases](https://github.com/amirreza4710/megaman/releases).

## [Unreleased]

## [0.1.0] - TBD

### Added
- Initial MCP Server release
- Tools: `read_megaman_doc`, `sync_megaman_branch`, `get_project_status`
- Resources: `megaman://docs/{docName}`
- Installable via `npx -y megaman-mcp`

### Security
- SSDLC/SPLC phase 0-7 complete (release automation + CycloneDX SBOM)
- Threat model (STRIDE + OWASP LLM) in `THREAT_MODEL.md`
- 26 abuse cases (AC-01..AC-26) with automated tests
- CodeQL + `npm audit` + Gitleaks as hard CI gates
- OIDC Trusted Publishing (no long-lived npm token)
- Dependabot alerts resolved (bumped `zod` to v4 `>=4.6.7`, SDK 1.32+ peer-compatible; `vitest >=5.1.2`)
