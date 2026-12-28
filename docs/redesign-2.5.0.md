# ReWakey 2.5.0 redesign notes

## Decisions

1. **Five themes.** Free users get Daylight (light) and Nightfall (dark), both
   monochrome like the logo. Pro adds Ember, Aurora and Lagoon. Every one of the
   five has a light, dark and mixed look; the free pair use the pick that
   matches the theme name, and a "Follow phone setting" switch swaps them at
   sunset.
2. **Mixed look.** Mixed keeps light cards and a light canvas for reading, and
   adds a dark bottom bar. It is a real combination, not a third flat palette.
3. **Theme preview.** A free user can open any Pro theme in a preview card. The
   theme is not applied until Pro is on. The preview shows the clock, a card,
   the two buttons and the bar colour.
4. **Logo.** `logo-black.png` is the owner's black R on white. `logo-white.png`
   is the white R on black. The free default is black. Pro can switch, and the
   switch is instant in the app and on the launcher.
5. **Launcher switch.** Both launcher entries are activity-aliases of the same
   MainActivity. Alarms, notifications and `rewakey://` links still open the
   same activity, so a logo switch cannot break an alarm. The native module
   enables the new alias before it disables the old one, so the phone never
   loses its icon. The choice is stored in native preferences, so a reboot keeps
   it.
6. **Splash and notification icon stay the brand mark.** Android picks the
   splash drawable from the activity theme at launch, and a notification icon
   must be a white silhouette. The app says this under the logo picker instead
   of pretending the splash follows the choice.
7. **Tabs.** Alarms, Explore, Stats, Pro, Settings. Explore holds the mission
   gallery and opens the Focus timer, Sleep sounds and Timetable screens, so no
   feature was lost when the old five tabs went away.
8. **Settings groups.** Account (subscription and Refer & Earn inside), Alarm,
   Appearance, Support, Legal, About, then the two protection switches. Every
   row has one short definition line.
9. **Crash reports.** Sentry is linked but off until a DSN exists. Nothing is
   sent without one. Privacy Policy 1(d) says what a report holds.
10. **Reliability.** The screen shows the real state, one fix per row, a 30
    second self-test through the native alarm path, and the brand autostart page
    when the phone has one. Failing states are never hidden.

## First run, taps after the Google sign-in

Before 2.5.0: five onboarding steps (Next x4, then Set my alarm), then a
four-card permission page and Continue. That is 6 taps at minimum, and the
optional mission and music pages made it longer.

After 2.5.0: Continue on the permission page, Next, Set alarm. That is 3 taps.
Optional wording, sound and repeat sit on one screen with good defaults, and the
alarm can be edited later.

## What is not in this build

- Google Play Billing is still not connected, so the Pro screen says payments
  open soon and the buy button is disabled.
- The mixed theme is not offered for the two free themes; it is a Pro look.
