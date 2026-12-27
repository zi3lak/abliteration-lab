# ABLITERATION · laboratorium

Publiczny raport z prac nad polskim modelem językowym ABLITERATION, zbudowanym na Bieliku.

Strona: https://zi3lak.github.io/abliteration-lab/
Kopia: https://cybersentinel.pl/abliteration/

## Co tu jest

Strona opisuje cały przebieg prac:

1. abliterację modelu Bielik-Minitron-7B-v3.0-Instruct (usunięcie kierunku odmowy z aktywacji),
2. kolejne rundy dostrajania LoRA od A1 do A8 oraz rundy kontrolne K1 i K2,
3. protokół oceny: test 17 promptów, test 40 pytań z 3 ziarnami i skaner zgody,
4. katalog wszystkich modeli linii ABLITERATION z wynikami testów,
5. trening na żywo: bieżąca runda, etap potoku i krzywa straty.

Modele nie są tu udostępniane do pobrania. Repozytorium zawiera wyłącznie stronę i dane wynikowe.

## Dane

`data/results.json` to migawka wyników dołączona do strony. Bieżące dane trafiają co kilka minut na gałąź `live` (`results.json` i `live.json`), skąd strona pobiera je automatycznie. Wszystkie liczby pochodzą z artefaktów treningu: zapisów trenera, raportów oceny i plików wyników. Sprzęt opisujemy wyłącznie dwoma znacznikami: NVIDIA i MacBook.

## Uruchomienie lokalne

```
python3 -m http.server 8000
```

i otwórz http://127.0.0.1:8000/. Strona nie ma zależności ani kroku budowania.

## Podziękowania

Model bazowy: Bielik-Minitron-7B-v3.0-Instruct, projekt SpeakLeash.
