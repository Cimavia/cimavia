import type { Theme } from "@react-navigation/native"; // ✗ noReactNavigationImport
import { ThemeProvider, useTheme } from "expo-router";

export { DarkTheme } from "@react-navigation/native"; // ✗ noReactNavigationImport

export const lazyTabs = () => import("@react-navigation/bottom-tabs"); // ✗ noReactNavigationImport
export const lazyStack = () => import(`@react-navigation/stack`); // ✗ noReactNavigationImport
export const required = require("@react-navigation/elements"); // ✗ noReactNavigationImport

vi.mock("@react-navigation/native", () => ({})); // ✗ noReactNavigationImport
export const actual = () => vi.importActual("@react-navigation/native"); // ✗ noReactNavigationImport

export const used = [ThemeProvider, useTheme, "react-navigation"] as const;
export type Used = Theme;
