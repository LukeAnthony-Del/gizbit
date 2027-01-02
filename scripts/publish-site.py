#!/usr/bin/env python3
"""Build the GitHub Pages site so the live Network and Terminal addresses stay the same."""

from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "_site"
NETWORK = ROOT / "Gizbit Network" / "Network"
TERMINAL = ROOT / "Gizbit Network" / "Terminal"

NETWORK_FILES = {
    "network.html": "index.html",
    "network.js": "app.js",
    "network-features.js": "network-features.js",
    "network-updates.js": "network-updates.js",
    "network-more.js": "network-more.js",
    "network.css": "styles.css",
    "network-sw.js": "sw.js",
    "network-manifest.json": "manifest.json",
    "network-link.js": "link.js",
    "network-apple-touch-icon.png": "apple-touch-icon.png",
    "network-icon-192.png": "icon-192.png",
    "network-icon-512.png": "icon-512.png",
    "network-sign-pen.png": "sign-pen.png",
    "network-mark-in.png": "mark-in.png",
    "network-mark-out.png": "mark-out.png",
    "network-success.mp3": "success.mp3",
    "network-ringtone.mp3": "ringtone.mp3",
    "network-cash-in.mp3": "cash-in.mp3",
    "network-tax-stamp.mp3": "tax-stamp.mp3",
    "network-vault-lock.mp3": "vault-lock.mp3",
    "network-session-bell.mp3": "session-bell.mp3",
    "network-low-balance.mp3": "low-balance.mp3",
    "network-tab-dashboard.png": "tab-dashboard.png",
    "network-tab-documents.png": "tab-documents.png",
    "network-tab-sessions.png": "tab-sessions.png",
    "network-casino-mark.png": "casino-mark.png",
    "network-casino-tab.png": "casino-tab.png",
    "network-gov-funds.png": "gov-funds.png",
    "network-gov-law.png": "gov-law.png",
    "network-gov-safe.png": "gov-safe.png",
    "network-gov-tax.png": "gov-tax.png",
    "network-gov-wallet.png": "gov-wallet.png",
    "network-birthday-cake.png": "birthday-cake.png",
    "network-session-live.png": "session-live.png",
    "fonts/network-outfit-latin.woff2": "fonts/outfit-latin.woff2",
    "fonts/OFL.txt": "fonts/OFL.txt",
    "vendor/network-firebase-app-compat.js": "vendor/firebase-app-compat.js",
    "vendor/network-firebase-auth-compat.js": "vendor/firebase-auth-compat.js",
    "vendor/network-firebase-database-compat.js": "vendor/firebase-database-compat.js",
}

TERMINAL_FILES = {
    "terminal.html": "index.html",
    "terminal.js": "app.js",
    "terminal-features.js": "terminal-features.js",
    "terminal-updates.js": "terminal-updates.js",
    "terminal-more.js": "terminal-more.js",
    "terminal.css": "styles.css",
    "terminal-sw.js": "sw.js",
    "terminal-manifest.json": "manifest.json",
    "terminal-apple-touch-icon.png": "apple-touch-icon.png",
    "terminal-icon-192.png": "icon-192.png",
    "terminal-icon-512.png": "icon-512.png",
    "terminal-sign-pen.png": "sign-pen.png",
    "terminal-success.mp3": "success.mp3",
    "terminal-vault-lock.mp3": "vault-lock.mp3",
    "terminal-tax-drop.png": "tax-drop.png",
}

NETWORK_TEXT = [
    ("vendor/network-firebase-app-compat.js", "vendor/firebase-app-compat.js"),
    ("vendor/network-firebase-auth-compat.js", "vendor/firebase-auth-compat.js"),
    ("vendor/network-firebase-database-compat.js", "vendor/firebase-database-compat.js"),
    ("network-firebase-app-compat.js", "firebase-app-compat.js"),
    ("network-firebase-auth-compat.js", "firebase-auth-compat.js"),
    ("network-firebase-database-compat.js", "firebase-database-compat.js"),
    ("fonts/network-outfit-latin.woff2", "fonts/outfit-latin.woff2"),
    ("network-outfit-latin.woff2", "outfit-latin.woff2"),
    ("network-apple-touch-icon.png", "apple-touch-icon.png"),
    ("network-icon-192.png", "icon-192.png"),
    ("network-icon-512.png", "icon-512.png"),
    ("network-gov-funds.png", "gov-funds.png"),
    ("network-gov-tax.png", "gov-tax.png"),
    ("network-gov-safe.png", "gov-safe.png"),
    ("network-gov-law.png", "gov-law.png"),
    ("network-tab-sessions.png", "tab-sessions.png"),
    ("network-tab-documents.png", "tab-documents.png"),
    ("network-casino-tab.png", "casino-tab.png"),
    ("network-sign-pen.png", "sign-pen.png"),
    ("network-birthday-cake.png", "birthday-cake.png"),
    ("network-mark-in.png", "mark-in.png"),
    ("network-mark-out.png", "mark-out.png"),
    ("network-success.mp3", "success.mp3"),
    ("network-ringtone.mp3", "ringtone.mp3"),
    ("network-cash-in.mp3", "cash-in.mp3"),
    ("network-tax-stamp.mp3", "tax-stamp.mp3"),
    ("network-vault-lock.mp3", "vault-lock.mp3"),
    ("network-session-bell.mp3", "session-bell.mp3"),
    ("network-low-balance.mp3", "low-balance.mp3"),
    ("network-manifest.json", "manifest.json"),
    ("network-link.js", "link.js"),
    ("network-sw.js", "sw.js"),
    ("network.css", "styles.css"),
    ("network.html", "index.html"),
    ("network.js", "app.js"),
    ("network\\.js|network-link\\.js|network-sw\\.js|network\\.html", "app\\.js|link\\.js|sw\\.js|index\\.html"),
]

TERMINAL_TEXT = [
    ("../Network/vendor/network-firebase-app-compat.js", "../vendor/firebase-app-compat.js"),
    ("../Network/vendor/network-firebase-auth-compat.js", "../vendor/firebase-auth-compat.js"),
    ("../Network/vendor/network-firebase-database-compat.js", "../vendor/firebase-database-compat.js"),
    ("../Network/fonts/network-outfit-latin.woff2", "../fonts/outfit-latin.woff2"),
    ("../Network/network-gov-tax.png", "../gov-tax.png"),
    ("../Network/network-gov-safe.png", "../gov-safe.png"),
    ("../Network/network-birthday-cake.png", "../birthday-cake.png"),
    ("../Network/network-link.js", "../link.js"),
    ("../Network/network.js", "../app.js"),
    ('base: "../Network/"', 'base: "../"'),
    ("terminal-apple-touch-icon.png", "apple-touch-icon.png"),
    ("terminal-icon-192.png", "icon-192.png"),
    ("terminal-icon-512.png", "icon-512.png"),
    ("terminal-sign-pen.png", "sign-pen.png"),
    ("terminal-success.mp3", "success.mp3"),
    ("terminal-vault-lock.mp3", "vault-lock.mp3"),
    ("terminal-tax-drop.png", "tax-drop.png"),
    ("terminal-manifest.json", "manifest.json"),
    ("terminal-sw.js", "sw.js"),
    ("terminal.css", "styles.css"),
    ("terminal.html", "index.html"),
    ("terminal.js", "app.js"),
]

TEXT_SUFFIXES = {".html", ".css", ".js", ".json"}


def rewrite(text, pairs):
    for old, new in pairs:
        text = text.replace(old, new)
    return text


def copy_mapped(source_root, dest_root, mapping, pairs):
    for src_name, dest_name in mapping.items():
        src = source_root / src_name
        dest = dest_root / dest_name
        dest.parent.mkdir(parents=True, exist_ok=True)
        if src.suffix in TEXT_SUFFIXES:
            dest.write_text(rewrite(src.read_text(), pairs))
        else:
            shutil.copy2(src, dest)


def main():
    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir()
    copy_mapped(NETWORK, SITE, NETWORK_FILES, NETWORK_TEXT)
    copy_mapped(TERMINAL, SITE / "terminal", TERMINAL_FILES, TERMINAL_TEXT)
    shutil.copy2(ROOT / ".nojekyll", SITE / ".nojekyll")


if __name__ == "__main__":
    main()
