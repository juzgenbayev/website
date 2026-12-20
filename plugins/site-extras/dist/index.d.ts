import type { QuartzEmitterPlugin } from "@quartz-community/types"

export interface SiteExtrasOptions {
  /** Old address -> current page slug, e.g. "pages/subpages/Foo": "pages/foo" */
  redirects?: Record<string, string>
  /** ?notrack on any page turns Google Analytics off in that browser; ?track turns it back on */
  analyticsOptOut?: boolean
}

declare const SiteExtras: QuartzEmitterPlugin<SiteExtrasOptions>
export default SiteExtras
