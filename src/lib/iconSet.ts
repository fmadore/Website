/**
 * Pre-bundled icons for offline use
 *
 * `registerIcons` (`icons.ts`) registers this set at startup to avoid runtime
 * API calls to api.iconify.design, improving LCP and reducing critical path latency.
 *
 * Icons are bundled directly into the JavaScript, eliminating network requests.
 * Each icon is a few hundred bytes of path data imported from its per-icon
 * module, so only the glyphs listed here reach the bundle — never a whole
 * icon font. That is also why the academic marks come from
 * `@iconify-icons/academicons` rather than the Academicons webfont/CSS: the
 * font would add a render-blocking stylesheet and a ~30 KB font file to
 * every page for the same eight glyphs.
 *
 * Academic identifiers (ORCID, Google Scholar, ResearchGate, DOI, open access,
 * Publons) all come from the Academicons set so they share one optical weight
 * wherever they sit side by side (footer, CV, bibliography actions).
 *
 * Brand icons that are not available in the installed packages (currently
 * Bluesky, Apple and the Microsoft Store) are bundled as local SVG data too, so no runtime fallback is needed.
 */

import type { IconifyIcon } from '@iconify/svelte';

// MDI icons
import mdiEmail from '@iconify-icons/mdi/email';
import mdiLinkedin from '@iconify-icons/mdi/linkedin';
import mdiGithub from '@iconify-icons/mdi/github';
import mdiMapMarker from '@iconify-icons/mdi/map-marker';
import mdiRss from '@iconify-icons/mdi/rss';
import mdiMoonWaningCrescent from '@iconify-icons/mdi/moon-waning-crescent';
import mdiWhiteBalanceSunny from '@iconify-icons/mdi/white-balance-sunny';
import mdiLoading from '@iconify-icons/mdi/loading';
import mdiFilePdfBox from '@iconify-icons/mdi/file-pdf-box';
import mdiWeb from '@iconify-icons/mdi/web';
import mdiTrendingUp from '@iconify-icons/mdi/trending-up';

// Academicons (academic identifiers and scholarly-infrastructure marks)
import academiconsGoogleScholar from '@iconify-icons/academicons/google-scholar';
import academiconsOrcid from '@iconify-icons/academicons/orcid';
import academiconsResearchgate from '@iconify-icons/academicons/researchgate';
import academiconsDoi from '@iconify-icons/academicons/doi';
import academiconsOpenAccess from '@iconify-icons/academicons/open-access';
import academiconsPublons from '@iconify-icons/academicons/publons';

// Lucide icons
import lucideCalendar from '@iconify-icons/lucide/calendar';
import lucideSearch from '@iconify-icons/lucide/search';
import lucideZoomIn from '@iconify-icons/lucide/zoom-in';
import lucideZoomOut from '@iconify-icons/lucide/zoom-out';
import lucideMaximize2 from '@iconify-icons/lucide/maximize-2';
import lucideMap from '@iconify-icons/lucide/map';
import lucideContrast from '@iconify-icons/lucide/contrast';
import lucideDownload from '@iconify-icons/lucide/download';
import lucideExpand from '@iconify-icons/lucide/expand';
import lucideShrink from '@iconify-icons/lucide/shrink';
import lucideX from '@iconify-icons/lucide/x';
import lucideChevronLeft from '@iconify-icons/lucide/chevron-left';
import lucideChevronRight from '@iconify-icons/lucide/chevron-right';
import lucideBriefcase from '@iconify-icons/lucide/briefcase';
import lucideGraduationCap from '@iconify-icons/lucide/graduation-cap';
import lucideCoins from '@iconify-icons/lucide/coins';
import lucideFileText from '@iconify-icons/lucide/file-text';
import lucidePresentation from '@iconify-icons/lucide/presentation';
import lucideAward from '@iconify-icons/lucide/award';
import lucideMapPin from '@iconify-icons/lucide/map-pin';
import lucideCircle from '@iconify-icons/lucide/circle';
import lucideMaximize from '@iconify-icons/lucide/maximize';
import lucideArrowUpRight from '@iconify-icons/lucide/arrow-up-right';
import lucidePlay from '@iconify-icons/lucide/play';

// Bluesky SVG path (bundled inline since not available in @iconify-icons packages)
// Source: Simple Icons - https://simpleicons.org/
const blueskyIcon = {
	body: '<path fill="currentColor" d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565C.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479c.815 2.736 3.713 3.66 6.383 3.364c.136-.02.275-.039.415-.056c-.138.022-.276.04-.415.056c-3.912.58-7.387 2.005-2.83 7.078c5.013 5.19 6.87-1.113 7.823-4.308c.953 3.195 2.05 9.271 7.733 4.308c4.267-4.882 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056c2.67.297 5.568-.628 6.383-3.364c.246-.828.624-5.79.624-6.478c0-.69-.139-1.861-.902-2.206c-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z"/>',
	width: 24,
	height: 24
};

// Apple SVG path (bundled inline since not available in @iconify-icons packages)
// Source: Simple Icons - https://simpleicons.org/
const appleIcon = {
	body: '<path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>',
	width: 24,
	height: 24
};

// Microsoft Store mark, drawn for this site in one ink (no installed set
// carries it): the store's bag, with the four Windows panes inside.
const microsoftStoreIcon = {
	body: '<g fill="none" stroke="currentColor" stroke-width="1.75"><path d="M8.5 7.5V6a3.5 3.5 0 0 1 7 0v1.5"/><path d="M3.5 7.5h17v13h-17z"/></g><path fill="currentColor" d="M7.5 9.75h4v4h-4zm5 0h4v4h-4zm-5 5h4v4h-4zm5 0h4v4h-4z"/>',
	width: 24,
	height: 24
};

// OpenAlex mark, drawn for this site in one ink (neither Academicons nor
// Simple Icons ships it yet): the three linked nodes of the OpenAlex emblem.
const openalexIcon = {
	body: '<circle cx="12" cy="5.5" r="4" fill="currentColor"/><circle cx="5.7" cy="17.5" r="4" fill="currentColor"/><circle cx="18.3" cy="17.5" r="4" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M9.6 9.5 7.9 13.4M14.4 9.5l1.7 3.9"/>',
	width: 24,
	height: 24
};

/**
 * Every glyph the site draws, by the name `<Icon>` and `<GlyphSprite>` ask for
 * it. The module is on every page's critical path, so an icon nothing draws is
 * weight for nothing and one that is drawn but missing here is a request to
 * api.iconify.design: `iconSet.test.ts` fails on either.
 */
export const BUNDLED_ICONS: Readonly<Record<string, IconifyIcon>> = {
	// MDI
	'mdi:email': mdiEmail,
	'mdi:linkedin': mdiLinkedin,
	'mdi:github': mdiGithub,
	'mdi:map-marker': mdiMapMarker,
	'mdi:rss': mdiRss,
	'mdi:moon-waning-crescent': mdiMoonWaningCrescent,
	'mdi:white-balance-sunny': mdiWhiteBalanceSunny,
	'mdi:loading': mdiLoading,
	'mdi:file-pdf-box': mdiFilePdfBox,
	'mdi:trending-up': mdiTrendingUp,
	'mdi:web': mdiWeb,

	// Simple Icons and local marks
	'simple-icons:bluesky': blueskyIcon,
	'simple-icons:apple': appleIcon,
	'local:microsoft-store': microsoftStoreIcon,
	'local:openalex': openalexIcon,

	// Academicons
	'academicons:google-scholar': academiconsGoogleScholar,
	'academicons:orcid': academiconsOrcid,
	'academicons:researchgate': academiconsResearchgate,
	'academicons:doi': academiconsDoi,
	'academicons:open-access': academiconsOpenAccess,
	'academicons:publons': academiconsPublons,

	// Lucide
	'lucide:calendar': lucideCalendar,
	'lucide:search': lucideSearch,
	'lucide:zoom-in': lucideZoomIn,
	'lucide:zoom-out': lucideZoomOut,
	'lucide:maximize-2': lucideMaximize2,
	'lucide:map': lucideMap,
	'lucide:contrast': lucideContrast,
	'lucide:download': lucideDownload,
	'lucide:expand': lucideExpand,
	'lucide:shrink': lucideShrink,
	'lucide:x': lucideX,
	'lucide:chevron-left': lucideChevronLeft,
	'lucide:chevron-right': lucideChevronRight,
	'lucide:briefcase': lucideBriefcase,
	'lucide:graduation-cap': lucideGraduationCap,
	'lucide:coins': lucideCoins,
	'lucide:file-text': lucideFileText,
	'lucide:presentation': lucidePresentation,
	'lucide:award': lucideAward,
	'lucide:map-pin': lucideMapPin,
	'lucide:circle': lucideCircle,
	'lucide:maximize': lucideMaximize,
	'lucide:arrow-up-right': lucideArrowUpRight,
	'lucide:play': lucidePlay
};
