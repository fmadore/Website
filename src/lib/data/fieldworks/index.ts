import type { Fieldwork } from '#lib/types/index.ts';
import { loadData } from '#lib/utils/dataLoader.ts';
import { sortByYear, extractUnique } from '#lib/utils/dataAggregation.ts';

// Define all template IDs to filter out
const templateIds = ['fieldwork-template-id'];

// Dynamically import all fieldwork files, excluding index.ts, the template and filters.svelte.ts
const fieldworkModules = import.meta.glob<Record<string, unknown>>(
	['./*.ts', '!./index.ts', '!./*.test.ts', '!./fieldwork-template.ts', '!./filters.svelte.ts'],
	{ eager: true }
);

// Load and filter all fieldworks using the utility function
const allFieldworks: Fieldwork[] = loadData<Fieldwork>(fieldworkModules, templateIds, 'fieldwork');

// Sort by year (most recent first)
export const fieldworksByDate = sortByYear(allFieldworks);

// Get all unique values
export const allCountries = extractUnique(allFieldworks, 'country');
export const allProjects = extractUnique(allFieldworks, 'project');

// Export the full list of fieldworks
export { allFieldworks };
