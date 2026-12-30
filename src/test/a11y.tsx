import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'jest-axe'

import { renderApp } from '@/app/test/renderApp'
import type { Role } from '@/shared/api'
import { seedIds } from '@/shared/api/mock/seed'

/**
 * What the accessibility specs share (spec 004; Git Issue 132). The per-role sweep lives in one spec file for each
 * role (`a11y.contributor.spec.tsx`, `a11y.user.spec.tsx`, `a11y.admin.spec.tsx`) so Jest runs the three side by side.
 * The checks that are not a sweep over the roles are in `a11y.library.spec.tsx`, `a11y.forms.spec.tsx` and
 * `a11y.spec.tsx` (Git Issue 172).
 */

export async function expectNoViolations() {
  expect(await axe(document.body)).toHaveNoViolations()
}

/** Waits for a section's heading and for its data to finish loading. */
export async function sectionReady(title: string) {
  await screen.findByRole('heading', { level: 1, name: title })
  await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
}

const SECTIONS: readonly (readonly [url: string, title: string])[] = [
  // Git Issue 111: Home, what needs attention.
  ['/', 'Home'],
  ['/languages', 'Languages'],
  // Spec 024: a language's page (Apps tab).
  ['/languages/sw', 'Swahili'],
  // Spec 007: the language-scoped sections, their lists and a saved item's page.
  ['/library', 'Language library'],
  ['/library?tab=phonemes', 'Language library'],
  ['/library?tab=syllables', 'Language library'],
  ['/library?tab=words', 'Language library'],
  ['/library?tab=sentences', 'Language library'],
  [`/library?tab=letters&asset=${seedIds.grapheme('c')}`, 'Language library'],
  [`/library?tab=words&asset=${seedIds.word('cat')}`, 'Language library'],
  // Git Issue 41: what still needs a recording.
  ['/library/worklist', 'Recording worklist'],
  // Git Issue 58: a snapshot's address (the seed has none; the page's own spec checks one with axe).
  ['/library/snapshots/en-2026-10-01.1', 'Library snapshot'],
  // Git Issue 43: the parent app's UI text (empty in the seed; the page's own spec checks it with strings).
  ['/ui-text', 'UI text'],
  // Git Issue 62: the review assignments, and the seed's overdue one.
  ['/review-assignments', 'Review assignments'],
  [`/review-assignments/${seedIds.reviewAssignment}`, 'Review assignments'],
  ['/inventory', 'Content versions'],
  // Git Issue 58: a version's page, of a published one.
  [`/inventory/versions/${seedIds.publishedVersion}`, 'Content version'],
  // Git Issue 46: the activity library, with a book's language tier picked.
  ['/activity-library?engine=word-garden&book=the-fox&language=sw', 'Activity library'],
  // Git Issue 75 (US6): a language with no versions of a game, checked against the game's lists (the check path).
  ['/activity-library?engine=feed-the-monster&language=zu', 'Activity library'],
  // CLT-130: a language's asset set and its apps' checks.
  ['/inventory/requirements/language-assets', 'Language assets'],
  // Git Issue 75: a game's requirement versions (none saved in the seed; its own spec checks it with versions).
  ['/inventory/requirements/word-garden/versions', 'Requirement versions'],
  ['/upload', 'Upload content'],
  // Git Issue 123: the manifests list.
  ['/manifests', 'Manifests'],
  // Git Issue 65: the groups list, and an open and a closed group of the seed.
  ['/groups', 'Groups'],
  ['/groups/91000000-0000-4000-8000-000000000001', 'Groups'],
  ['/groups/91000000-0000-4000-8000-000000000002', 'Groups'],
  ['/publish', 'Publish'],
  ['/tokens', 'MCP & developer tools'],
  // Spec 008: the apps list, an app with its contents and schema, and a content (Form tab).
  ['/apps', 'Game library'],
  ['/apps/40000000-0000-4000-8000-000000000001', 'Game library'],
  ['/apps/40000000-0000-4000-8000-000000000001/contents/50000000-0000-4000-8000-000000000001', 'Game library'],
  // Spec 013: an app's schema versions and one version.
  ['/apps/40000000-0000-4000-8000-000000000001/schema/versions', 'Game library'],
  ['/apps/40000000-0000-4000-8000-000000000001/schema/versions/1', 'Game library'],
]

/** Every section at every URL above, and a manifest opened from the list, signed in as `role`. */
export function describeAccessibilityFor(role: Role) {
  describe('accessibility: axe finds no violations (spec 004)', () => {
    describe(`signed in as ${role}`, () => {
      it.each(SECTIONS)('%s', async (url, title) => {
        renderApp({ url, signedInAs: role })
        await sectionReady(title)
        await expectNoViolations()
      })
    })

    // Git Issue 123: a manifest's address holds an id the mock makes on its first read, so it is opened from the list.
    it(`a manifest, opened from the list, signed in as ${role}`, async () => {
      renderApp({ url: '/manifests', signedInAs: role })
      await sectionReady('Manifests')
      // Git Issue 116: the list is a panel of links (name, language, purpose); the manifest opens beside it, its name an h2.
      await userEvent.click(await screen.findByRole('link', { name: /^English/ }))
      await screen.findByRole('heading', { level: 2, name: 'English' })
      await waitFor(() => expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument())
      await expectNoViolations()
    })
  })
}
