// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/testing';
import { NgModule, provideZoneChangeDetection } from '@angular/core';
import { getTestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting
} from '@angular/platform-browser/testing';

// TestBed is zoneless by default since v21; the app runs on zone.js (see main.ts), so the
// tests do too — otherwise fixtures auto-detect changes and the specs written for zone
// semantics trip ExpressionChangedAfterItHasBeenChecked.
@NgModule({ providers: [provideZoneChangeDetection()] })
class ZoneChangeDetectionTestingModule {}

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(
  [BrowserTestingModule, ZoneChangeDetectionTestingModule],
  platformBrowserTesting(), {
    teardown: { destroyAfterEach: false }
}
);
