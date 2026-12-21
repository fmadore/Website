/**
 * Pre-bundled icons for offline use
 *
 * This module registers all icons at build time to avoid runtime API calls
 * to api.iconify.design, improving LCP and reducing critical path latency.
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

import { addIcon } from '@iconify/svelte';

// MDI icons
import mdiEmail from '@iconify-icons/mdi/email';
import mdiLinkedin from '@iconify-icons/mdi/linkedin';
import mdiGithub from '@iconify-icons/mdi/github';
import mdiMapMarker from '@iconify-icons/mdi/map-marker';
import mdiRss from '@iconify-icons/mdi/rss';
import mdiChevronUp from '@iconify-icons/mdi/chevron-up';
import mdiChevronDown from '@iconify-icons/mdi/chevron-down';
import mdiMoonWaningCrescent from '@iconify-icons/mdi/moon-waning-crescent';
import mdiWhiteBalanceSunny from '@iconify-icons/mdi/white-balance-sunny';
import mdiMagnify from '@iconify-icons/mdi/magnify';
import mdiClose from '@iconify-icons/mdi/close';
import mdiCheckboxMarked from '@iconify-icons/mdi/checkbox-marked';
import mdiCheckboxBlankOutline from '@iconify-icons/mdi/checkbox-blank-outline';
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
import lucideFilter from '@iconify-icons/lucide/filter';
import lucideStar from '@iconify-icons/lucide/star';
import lucideCalendar from '@iconify-icons/lucide/calendar';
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
import lucidePin from '@iconify-icons/lucide/pin';
import lucideQuote from '@iconify-icons/lucide/quote';
import lucideBriefcase from '@iconify-icons/lucide/briefcase';
import lucideGraduationCap from '@iconify-icons/lucide/graduation-cap';
import lucideCoins from '@iconify-icons/lucide/coins';
import lucideFileText from '@iconify-icons/lucide/file-text';
import lucidePresentation from '@iconify-icons/lucide/presentation';
import lucideAward from '@iconify-icons/lucide/award';
import lucideMapPin from '@iconify-icons/lucide/map-pin';
import lucideCircle from '@iconify-icons/lucide/circle';
import lucideArrowDownWideNarrow from '@iconify-icons/lucide/arrow-down-wide-narrow';
import lucideArrowDownAZ from '@iconify-icons/lucide/arrow-down-a-z';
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
 * Register all icons for string-based usage.
 * Call this once at app startup (in +layout.svelte).
 */
export function registerIcons(): void {
	// MDI icons
	addIcon('mdi:email', mdiEmail);
	addIcon('mdi:linkedin', mdiLinkedin);
	addIcon('mdi:github', mdiGithub);
	addIcon('mdi:map-marker', mdiMapMarker);
	addIcon('mdi:rss', mdiRss);
	addIcon('mdi:chevron-up', mdiChevronUp);
	addIcon('mdi:chevron-down', mdiChevronDown);
	addIcon('mdi:moon-waning-crescent', mdiMoonWaningCrescent);
	addIcon('mdi:white-balance-sunny', mdiWhiteBalanceSunny);
	addIcon('mdi:magnify', mdiMagnify);
	addIcon('mdi:close', mdiClose);
	addIcon('mdi:checkbox-marked', mdiCheckboxMarked);
	addIcon('mdi:checkbox-blank-outline', mdiCheckboxBlankOutline);
	addIcon('mdi:loading', mdiLoading);
	addIcon('mdi:file-pdf-box', mdiFilePdfBox);
	addIcon('mdi:trending-up', mdiTrendingUp);
	addIcon('mdi:web', mdiWeb);

	// Simple Icons & local marks
	addIcon('simple-icons:bluesky', blueskyIcon);
	addIcon('simple-icons:apple', appleIcon);
	addIcon('local:microsoft-store', microsoftStoreIcon);
	addIcon('local:openalex', openalexIcon);

	// Academicons
	addIcon('academicons:google-scholar', academiconsGoogleScholar);
	addIcon('academicons:orcid', academiconsOrcid);
	addIcon('academicons:researchgate', academiconsResearchgate);
	addIcon('academicons:doi', academiconsDoi);
	addIcon('academicons:open-access', academiconsOpenAccess);
	addIcon('academicons:publons', academiconsPublons);

	// Lucide icons
	addIcon('lucide:filter', lucideFilter);
	addIcon('lucide:star', lucideStar);
	addIcon('lucide:calendar', lucideCalendar);
	addIcon('lucide:zoom-in', lucideZoomIn);
	addIcon('lucide:zoom-out', lucideZoomOut);
	addIcon('lucide:maximize-2', lucideMaximize2);
	addIcon('lucide:map', lucideMap);
	addIcon('lucide:contrast', lucideContrast);
	addIcon('lucide:download', lucideDownload);
	addIcon('lucide:expand', lucideExpand);
	addIcon('lucide:shrink', lucideShrink);
	addIcon('lucide:x', lucideX);
	addIcon('lucide:chevron-left', lucideChevronLeft);
	addIcon('lucide:chevron-right', lucideChevronRight);
	addIcon('lucide:pin', lucidePin);
	addIcon('lucide:quote', lucideQuote);
	addIcon('lucide:briefcase', lucideBriefcase);
	addIcon('lucide:graduation-cap', lucideGraduationCap);
	addIcon('lucide:coins', lucideCoins);
	addIcon('lucide:file-text', lucideFileText);
	addIcon('lucide:presentation', lucidePresentation);
	addIcon('lucide:award', lucideAward);
	addIcon('lucide:map-pin', lucideMapPin);
	addIcon('lucide:circle', lucideCircle);
	addIcon('lucide:arrow-down-wide-narrow', lucideArrowDownWideNarrow);
	addIcon('lucide:arrow-down-a-z', lucideArrowDownAZ);
	addIcon('lucide:maximize', lucideMaximize);
	addIcon('lucide:arrow-up-right', lucideArrowUpRight);
	addIcon('lucide:play', lucidePlay);
}

// Export individual icons for direct usage if preferred
export {
	// MDI
	mdiEmail,
	mdiLinkedin,
	mdiGithub,
	mdiMapMarker,
	mdiRss,
	mdiChevronUp,
	mdiMoonWaningCrescent,
	mdiWhiteBalanceSunny,
	mdiMagnify,
	mdiClose,
	mdiCheckboxMarked,
	mdiCheckboxBlankOutline,
	mdiLoading,
	mdiFilePdfBox,
	mdiWeb,
	mdiTrendingUp,
	// Simple Icons & local marks
	blueskyIcon,
	appleIcon,
	microsoftStoreIcon,
	openalexIcon,
	// Academicons
	academiconsGoogleScholar,
	academiconsOrcid,
	academiconsResearchgate,
	academiconsDoi,
	academiconsOpenAccess,
	academiconsPublons,
	// Lucide
	lucideFilter,
	lucideStar,
	lucideCalendar,
	lucideZoomIn,
	lucideZoomOut,
	lucideMaximize2,
	lucideMap,
	lucideContrast,
	lucideDownload,
	lucideExpand,
	lucideShrink,
	lucideX,
	lucideChevronLeft,
	lucideChevronRight,
	lucidePin,
	lucideQuote,
	lucideBriefcase,
	lucideGraduationCap,
	lucideCoins,
	lucideFileText,
	lucidePresentation,
	lucideAward,
	lucideMapPin,
	lucideCircle,
	lucideArrowDownWideNarrow,
	lucideArrowDownAZ,
	mdiChevronDown
};
