import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOOTER_SIDEBAR_MODULES,
  NAVIGATION_MENUS,
  PRIMARY_SIDEBAR_MODULES,
  getTotalNavigationSubmenuCount,
} from '../data/navigationMenu';

test('navigationMenu matches exact 13 primary sidebar modules in staff-trial-navigation.json order', () => {
  assert.deepEqual(
    PRIMARY_SIDEBAR_MODULES.map((m) => m.label),
    [
      'Dashboard',
      'Rentals',
      'Leasing',
      'Accounting',
      'Maintenance',
      'Tasks',
      'Communication',
      'Calendars',
      'Files',
      'Reports',
      'Analytics Hub',
      'Add-on services',
      'Shortcuts',
    ]
  );
});

test('navigationMenu matches exact 3 footer modules in staff-trial-navigation.json order', () => {
  assert.deepEqual(
    FOOTER_SIDEBAR_MODULES.map((m) => m.label),
    ['Help & Support', 'Settings', 'Account']
  );
});

test('navigationMenu contains all 12 menus and exact 78 submenu/action items', () => {
  assert.equal(Object.keys(NAVIGATION_MENUS).length, 12);
  assert.equal(getTotalNavigationSubmenuCount(), 78);

  assert.equal(NAVIGATION_MENUS.rentals.length, 5);
  assert.equal(NAVIGATION_MENUS.leasing.length, 7);
  assert.equal(NAVIGATION_MENUS.accounting.length, 10);
  assert.equal(NAVIGATION_MENUS.maintenance.length, 4);
  assert.equal(NAVIGATION_MENUS.tasks.length, 5);
  assert.equal(NAVIGATION_MENUS.communication.length, 8);
  assert.equal(NAVIGATION_MENUS.calendars.length, 1);
  assert.equal(NAVIGATION_MENUS.files.length, 2);
  assert.equal(NAVIGATION_MENUS.shortcuts.length, 19);
  assert.equal(NAVIGATION_MENUS['help-support'].length, 6);
  assert.equal(NAVIGATION_MENUS.settings.length, 9);
  assert.equal(NAVIGATION_MENUS.account.length, 2);
});

test('navigationMenu Shortcuts lists all 19 observed quick actions in exact trial order', () => {
  assert.deepEqual(
    NAVIGATION_MENUS.shortcuts.map((s) => s.label),
    [
      'Add lease',
      'Receive tenant payment',
      'Record owner contribution',
      'Owner draw by check',
      'Record check',
      'Record deposit',
      'Print checks',
      'Collect management fees',
      'Pay out management income accounts',
      'Record bill',
      'Pay bills by check',
      'Add to do',
      'Add resident request',
      'Add rental owner request',
      'Add contact request',
      'Add work order',
      'Income statement',
      'Income statement detailed',
      'Rental owner statement',
    ]
  );
});
