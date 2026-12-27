# Krafttraining

Web-App zum Dokumentieren von Krafttraining. Reine Dateien, kein Build, keine fremden Bibliotheken. Unabhängig von `laufplan` und `trainingsplanung`.
Stand: Etappe 3 (Login, Block per Text anlegen und kopieren, Training erfassen, Steigerungsvorschläge, Schmerzabfrage, Kurven, Sicherungsdatei, CSV-Export).

## Supabase einrichten (einmalig)

Die Bezeichnungen im Supabase-Dashboard können leicht abweichen.

1. Auf supabase.com ein **neues, eigenes** Projekt anlegen, Region Frankfurt (eu-central-1). Die Region lässt sich später nicht ändern.
2. **SQL Editor** öffnen, den ganzen Inhalt von `datenbank/schema.sql` einfügen und ausführen.
3. Unter **Authentication → Users** einen Nutzer mit E-Mail und Passwort anlegen und als bestätigt markieren.
4. In den Einstellungen von **Authentication** die Registrierung neuer Nutzer ausschalten.
5. Projekt-URL und **publishable key** in `js/konfig.js` eintragen. Nie den secret key.
6. In der App unter Mehr → Konto und Cloud anmelden, auf jedem Gerät einmal. Auf dem iPhone zuerst zum Home-Bildschirm hinzufügen und dann dort anmelden, denn Safari und die App auf dem Home-Bildschirm haben getrennte Speicher.

## Aufbau

- `js/modell.js`: Datensätze und Prüfregeln. Bei neuen Typen oder Feldern `MODELL` erhöhen.
- `js/erkennen.js`: Text → Block. `js/entwurf.js`: Vorschau prüfen und speichern
- `js/uebungen.js`: Übungsdatenbank, ähnliche Namen, Zusammenführen (nur ein Verweis, deshalb umkehrbar)
- `js/logik.js`: Werte vom letzten Mal, Eingabe prüfen
- `js/schmerz.js`: Regionen und Schmerz am Folgetag (gespeichert beim Trainingstag, fehlend ist nicht 0)
- `js/kurven.js`: 1RM und Volumen je Training. `js/diagramm.js`: zeichnet die Kurven
- `js/progression.js`: Steigerungsvorschläge und Schwellen (nur Vorschlag, nie Änderung). `js/export.js`: CSV
- `js/speicher.js`, `js/sync.js`: Speicher auf dem Gerät, Abgleich mit Supabase
- `js/heute.js`, `js/training.js`, `js/bloecke.js`, `js/verlauf.js`, `js/mehr.js`, `js/app.js`: Oberfläche
- `sw.js`: Offline-Betrieb. **Nach jeder Änderung `VERSION` erhöhen**, sonst bleibt auf dem Handy die alte Fassung.
- `tests.html`, `js/tests.js`: automatische Tests, nur lokal, werden nicht veröffentlicht

Ein Training enthält eine Kopie des Plans, damit spätere Planänderungen den Verlauf nicht verfälschen. Bei zwei Änderungen an derselben Übung gewinnt die neuere.

Trainings- und Gesundheitsdaten und Sicherungsdateien gehören nicht in diesen Ordner, weil er veröffentlicht wird.

Unter `127.0.0.1` und `localhost` hat der Browser getrennte Speicher: Zum Ausprobieren `127.0.0.1` ohne Anmeldung nehmen, dann landet nichts in der Cloud.

Lokal starten: `ruby -run -e httpd . -p 8124`, dann `http://localhost:8124` öffnen. Mit `?heute=2027-01-04` lässt sich lokal ein Tag simulieren.
