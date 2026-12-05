import type { TestProject } from 'vitest/node'
import { assertStackReady, resolveLocalStack } from './localStack'

/** Runs once per `npm run test:integration`: find the local stack, check it, hand it to the tests. */
export default async function setup(project: TestProject) {
  const stack = resolveLocalStack()
  await assertStackReady(stack)
  project.provide('localStack', stack)
}
