import os
import time
from playwright.sync_api import sync_playwright

ROOT = r"C:\Users\hbib6\.gemini\antigravity\scratch\mijote"
OUT_DIR = os.path.join(ROOT, "docs", "screenshots")
os.makedirs(OUT_DIR, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page.goto("http://localhost:5179", wait_until="networkidle")
    time.sleep(0.5)

    # Load example temporarily for rich screenshots if empty
    load_btn = page.locator("button:has-text('charger un exemple')")
    if load_btn.count() > 0:
        load_btn.first.click()
        time.sleep(0.6)

    # 1. Cuisine overview
    page.screenshot(path=os.path.join(OUT_DIR, "01-cuisine.png"))

    # 2. Frigo
    page.locator("button:has-text('Frigo')").first.click()
    time.sleep(0.9)
    page.screenshot(path=os.path.join(OUT_DIR, "02-frigo.png"))

    # 3. Placard
    page.locator("nav[aria-label=\"Changer d'angle dans la cuisine\"] button:has-text('Placard')").click()
    time.sleep(0.9)
    page.screenshot(path=os.path.join(OUT_DIR, "03-placard.png"))

    # 4. Recettes
    page.locator("header nav button:has-text('Recettes')").click()
    time.sleep(0.5)
    page.screenshot(path=os.path.join(OUT_DIR, "04-recettes.png"))

    # 5. Détail recette (Spaghetti à la tomate)
    page.locator("button:has-text('Spaghetti à la tomate')").first.click()
    time.sleep(0.5)
    page.screenshot(path=os.path.join(OUT_DIR, "05-recette-detail.png"))

    # 6. Courses
    page.locator("header nav button:has-text('Courses')").click()
    time.sleep(0.5)
    page.screenshot(path=os.path.join(OUT_DIR, "06-courses.png"))

    # 7. Ticket OCR
    page.locator("header nav button:has-text('Cuisine')").click()
    time.sleep(0.4)
    page.locator("button:has-text('Scanner un ticket')").click()
    time.sleep(0.5)
    page.screenshot(path=os.path.join(OUT_DIR, "07-ticket.png"))

    # Clean up example data before closing so SQLite remains clean
    page.locator("button[aria-label='Ouvrir les paramètres alimentaires et de cuisine']").click()
    time.sleep(0.3)
    clear_btn = page.locator("button:has-text('Effacer les exemples')")
    if clear_btn.count() > 0:
        clear_btn.click()
        time.sleep(0.4)

    browser.close()

print("Captured 7 screenshots in", OUT_DIR)
