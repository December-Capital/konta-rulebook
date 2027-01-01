# konta-rulebook

Regulile fiscale ale Moldovei, scrise ca date pe care un program le poate citi: cotele de impozit,
plafoanele, termenele de plată și planul de conturi după care își ține o firmă contabilitatea.
Fiecare cifră are data de la care se aplică și legea din care vine.

> **Atenție: datele de aici sunt ciorne.** Le-am luat din ce publică Ministerul Finanțelor,
> Serviciul Fiscal de Stat și Casa Națională de Asigurări Sociale, dar un contabil autorizat nu le-a
> verificat încă în textul legii. Nu le folosiți pentru declarații reale până nu le aprobă.

## De ce este public

Cine alege un program de contabilitate nou are dreptul să întrebe de unde știe că impozitele ies
corect. Aici poate citi singur fiecare regulă și sursa ei. Dacă găsiți o greșeală, scrieți-ne pe
GitHub sau propuneți direct corectura.

## Cum sunt ținute regulile

Nicio cifră nu stă aici fără trimitere la legea sau hotărârea din care vine.

Legea se schimbă și în timpul anului, iar fiecare schimbare rămâne vizibilă cu data ei. Plafonul de
la care o firmă trebuie să plătească TVA, de exemplu, s-a schimbat de două ori în 2026.

O regulă aprobată nu se mai rescrie. O corectură se adaugă alături, ca să se poată vedea oricând
după ce reguli s-a calculat o declarație depusă deja.

Planul de conturi, adică lista oficială a conturilor în care o firmă își înregistrează operațiunile,
este copiat din textul ordinului Ministerului Finanțelor nr. 119/2013, așa cum se aplică din
1 ianuarie 2020. Un program verifică apoi să nu lipsească și să nu se repete niciun cont.

## Calendarul fiscal

Tot aici sunt termenele de depunere și de plată (TVA12, IPC21, VEN12, IU17, contribuțiile CNAS și
primele CNAM, rapoartele statistice și celelalte), zilele de sărbătoare din Codul muncii și
schimbările din lege, fiecare cu actul și articolul din care vine. Un termen care cade într-o zi de
odihnă se mută doar când actul o cere, iar un program verifică datele calculate cu cele publicate de
SFS și CNAS. Din aceleași fișiere se generează calendarul de pe
[konta.md/calendar](https://konta.md/calendar/), cu abonament în calendarul telefonului și flux RSS
al schimbărilor.

## Declarațiile fiscale

În `returns/` este Declarația privind TVA (TVA12) cu anexele TVA FACT și TVA LIVR, așa cum arată
formularul publicat de SFS: fiecare boxă cu numărul și denumirea ei, cu formula tipărită pe formular
(de exemplu boxa 12 este 1+3+5+6) și cu propoziția din modul de completare care spune ce se scrie
în ea. După aceste date aplicația Konta completează declarația unei luni din facturile și avansurile
înregistrate. Este un proiect: nu a fost încă verificată de un contabil autorizat și nici comparată
cu o declarație depusă.

## Taxarea inversă

În `vat/md-reverse-charge.json` sunt livrările din țară la care TVA o calculează cumpărătorul, iar
vânzătorul scrie pe factură „Taxare inversă”, fără suma TVA: energia electrică și gazele naturale
livrate unui comerciant (art. 101⁷ din Codul fiscal, de la 1 ianuarie 2026) și cerealele și
semințele oleaginoase de la pozițiile tarifare 1001-1005, 1007, 1201, 1205 și 120600 (art. 101⁹, de
la 1 ianuarie 2027). Modul de completare a Declarației privind TVA spune în ce boxe trece
cumpărătorul energia (7, 8, 16 și 17); pentru cereale și pentru vânzător nu spune încă nimic.

## Exemple de calcul al salariului

În `vectors/payroll-md-2026.json` sunt exemple de salarii calculate lună de lună după metoda
cumulativă din HG nr. 697/2014, cu valorile din `md-2026`: primul este exemplul publicat de SFS
(brut 10.000 lei, primă 900, scutire 2.475, venit impozabil 6.625, impozit 795, net 8.305,
CNAS 2.400), apoi persoane întreținute, plafonul scutirii personale și rotunjirea la ban. În
`vectors/payroll-md-2027.json` sunt aceleași cazuri cu valorile din `md-2027` (scutirea personală
40.020 lei pe an, salariul minim 7.000): la brut 10.000 lei, scutire 3.335, venit impozabil 5.765,
impozit 691,80, net 8.408,20. Aceleași
exemple le trec două programe scrise separat: calculul salariilor din aplicația Konta și
calculatorul de pe [konta.md/calculator-salariu](https://konta.md/calculator-salariu/). Dacă unul
dintre ele diferă cu un ban, testele lui cad. Fișierul nu repetă cotele: cine îl rulează le citește
din acest registru, așa că o cotă schimbată aici face exemplele să cadă până sunt recalculate.

## Ce nu știm încă

- Dacă e-Factura va deveni obligatorie pentru toate firmele, și de când.
- Dacă plafonul de rambursare a TVA crește la 70% pentru firmele care folosesc e-Factura.
- Dacă salariul minim de 7.600 lei din sectorul real, stabilit prin convenție colectivă de la
  1 ianuarie 2027, este obligatoriu pentru orice angajator privat. Cifrele pentru 2027 vin din Legea
  nr. 247/2026, din legile bugetelor pe 2027 (nr. 308/2026 și nr. 309/2026) și din hotărârile
  Guvernului, toate publicate în Monitorul Oficial.

## Pentru cine vrea să contribuie

Formatul datelor și regulile pentru modificări sunt în [docs/FORMAT.md](docs/FORMAT.md).

---

Datele din `data/` și `charts/` sunt sub licența [CC BY 4.0](LICENSE): le puteți folosi liber,
inclusiv în scop comercial, dacă menționați sursa. Instrumentele și schemele sunt sub licența MIT.
© 2026 December Capital.
