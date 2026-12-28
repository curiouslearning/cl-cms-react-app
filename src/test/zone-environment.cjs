/**
 * The usual test environment with the process in another time zone, for a spec whose rule depends on the reader's zone
 * (jest.config.js runs everything else in UTC). A spec asks for it in its first comment:
 *
 *   @jest-environment <rootDir>/src/test/zone-environment.cjs
 *   @jest-environment-options {"timeZone": "America/New_York"}
 *
 * It is set here, on Node's own `process.env`: a spec's `process.env` is a copy, and changing it moves no clock.
 */
const BrowserLikeEnvironment = require('./jsdom-environment.cjs')

class ZoneEnvironment extends BrowserLikeEnvironment {
  constructor(config, context) {
    const { timeZone } = config.projectConfig.testEnvironmentOptions
    if (typeof timeZone !== 'string') throw new Error('zone-environment.cjs needs @jest-environment-options {"timeZone": "…"}')
    super(config, context)
    this.previousZone = process.env.TZ
    process.env.TZ = timeZone
  }

  async teardown() {
    // The worker runs other specs after this one.
    if (this.previousZone === undefined) delete process.env.TZ
    else process.env.TZ = this.previousZone
    await super.teardown()
  }
}

module.exports = ZoneEnvironment
