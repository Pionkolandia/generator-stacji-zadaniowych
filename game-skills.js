"use strict";

// Editorial matching rubric, not a measure of a pupil's progress.
// Each sentence describes the task behind the rating (see game.url in the catalog).
const skills = {
  logic: ["Logiczne myślenie", "brain-circuit", "Łączenie wskazówek i wykluczanie rozwiązań, które nie spełniają warunków."],
  plan: ["Planowanie", "route", "Przewidywanie skutków ruchu i ustalanie kolejności działań."],
  space: ["Wyobraźnia przestrzenna", "blocks", "Obracanie elementów w myślach i przewidywanie, jak do siebie pasują."],
  eye: ["Spostrzegawczość", "scan-eye", "Wyszukiwanie różnic, szczegółów i zależności między elementami."],
  focus: ["Koncentracja", "focus", "Utrzymywanie uwagi na kilku warunkach zadania jednocześnie."],
  solve: ["Rozwiązywanie problemów", "puzzle", "Sprawdzanie pomysłów i zmiana sposobu działania po nieudanej próbie."],
  shapes: ["Rozpoznawanie kształtów", "shapes", "Porównywanie konturów, wielkości i układów figur."],
  hands: ["Motoryka mała", "hand", "Precyzyjne chwytanie, przesuwanie i obracanie elementów."],
  count: ["Liczenie", "calculator", "Porównywanie liczebności, dodawanie i dobieranie składników sumy."],
  memory: ["Pamięć", "brain", "Zapamiętywanie położenia elementów i odtwarzanie informacji."],
  speed: ["Szybkość reakcji", "timer", "Szybkie podejmowanie decyzji podczas wyścigu z przeciwnikiem."],
  strategy: ["Strategia", "target", "Przewidywanie posunięć przeciwnika i dostosowywanie do nich własnych decyzji."]
};

function profile(scores, task) {
  return { scores, task };
}

const profiles = {
  "3 Traki": profile({ space: 100, shapes: 75, hands: 75, focus: 25 }, "Uczeń dobiera i obraca klocki tak, by ładunek nie wystawał ponad przyczepę."),
  "A kuku! Zoo": profile({ eye: 100, space: 75, hands: 75, shapes: 25 }, "Uczeń porównuje obrazek z klockami i ukrywa zwierzęta tak jak na karcie."),
  "Akademia Jazdy Konnej": profile({ plan: 100, logic: 75, solve: 50, focus: 50 }, "Uczeń wyznacza trasę przejazdu, uwzględniając kolejność przeszkód."),
  "Antywirus": profile({ plan: 100, solve: 100, space: 50, logic: 50 }, "Uczeń przewiduje, które przesunięcia grup klocków otworzą drogę do wyjścia."),
  "Antywirus Mutacja": profile({ solve: 100, plan: 100, logic: 50, focus: 50 }, "Uczeń szuka sekwencji przesunięć, która pozwoli usunąć wirusa z planszy."),
  "Arka Noego": profile({ logic: 100, space: 75, eye: 50, shapes: 25 }, "Uczeń dopasowuje kształty zwierząt, pilnując, by każda para znalazła się obok siebie."),
  "Atomowe Zagadki": profile({ count: 100, logic: 50, eye: 50, focus: 25 }, "Uczeń sumuje kropki i sprawdza, czy ich układ odpowiada warunkom zadania."),
  "Baszty i Maszty": profile({ space: 100, eye: 75, hands: 75, shapes: 25 }, "Uczeń porównuje wysokości wież i buduje zamek według projektu."),
  "Biedroneczki": profile({ eye: 100, logic: 50, count: 50, focus: 25 }, "Uczeń rozróżnia kolory, porównuje liczebność grup i rozmieszcza je na liściu."),
  "BLOK w BLOK": profile({ strategy: 100, space: 75, plan: 75, eye: 25 }, "Uczeń przewiduje odpowiedź przeciwnika i stara się zachować swój kolor na wierzchu."),
  "Blokada": profile({ logic: 100, plan: 75, space: 50, solve: 50 }, "Uczeń rozstawia radiowozy i sprawdza, czy zablokował każdą drogę ucieczki."),
  "Chess Peace": profile({ logic: 100, focus: 50, plan: 50, space: 50 }, "Uczeń analizuje zasięg figur szachowych i wyklucza niedozwolone ustawienia."),
  "Criss Cross Cube": profile({ space: 100, plan: 100, hands: 75, solve: 25 }, "Uczeń przewiduje, gdzie wewnątrz kostki mogą zderzyć się wkręcane śruby."),
  "Czerwony Kapturek": profile({ plan: 100, space: 75, logic: 50, solve: 50 }, "Uczeń łączy odcinki ścieżki, aby doprowadzić Kapturka do domu babci."),
  "Diamentowy Kod": profile({ logic: 100, solve: 75, focus: 50, eye: 50 }, "Uczeń łączy wskazówki o klejnotach, by ustalić położenie czerwonego diamentu."),
  "Dinozaury Tajemnicza Wyspa": profile({ logic: 100, space: 75, plan: 50, eye: 25 }, "Uczeń układa wyspy tak, by rozdzielić dinozaury mięsożerne i roślinożerne."),
  "Dress Code – modnie i wygodnie": profile({ eye: 100, logic: 75, shapes: 75, hands: 25 }, "Uczeń nakłada płytki z ubraniami i porównuje widoczny strój z ilustracją."),
  "Droga do Świątyni. Smocza edycja.": profile({ plan: 100, logic: 75, space: 50, solve: 50 }, "Uczeń sprawdza, które odcinki drogi po połączeniu utworzą właściwą trasę."),
  "Dropzone – strefa zrzutu": profile({ solve: 100, space: 100, plan: 50, hands: 50 }, "Uczeń buduje tor i poprawia jego przebieg po sprawdzeniu, gdzie spada kulka."),
  "Dzień i Noc": profile({ shapes: 100, eye: 100, space: 75, hands: 50 }, "Uczeń rozpoznaje klocki po ich sylwetkach i odtwarza układ z obrazka."),
  "Dziura w Całym": profile({ space: 100, shapes: 75, solve: 50, hands: 25 }, "Uczeń obraca części sera, szukając miejsca dla wszystkich myszek."),
  "Fabryka Robotów": profile({ plan: 100, solve: 75, eye: 50, focus: 50 }, "Uczeń przewiduje, jak przesunięcie taśmy zmieni położenie części robotów."),
  "Genius Connection": profile({ solve: 100, speed: 75, space: 50, plan: 50 }, "Uczeń szuka połączenia między dwoma punktami i dopasowuje pozostałe elementy."),
  "Genius Gems": profile({ speed: 100, eye: 100, shapes: 75, solve: 50 }, "Uczeń ściga się z rywalem, rozpoznając układy klejnotów na planszy."),
  "Genius Square": profile({ speed: 100, shapes: 100, space: 75, solve: 50 }, "Uczeń szybko dopasowuje klocki do wolnych pól kwadratowej planszy."),
  "Genius Star": profile({ speed: 100, space: 100, shapes: 75, focus: 50 }, "Uczeń szuka miejsca dla figur w ramce gwiazdy, zanim zrobi to przeciwnik."),
  "Gnomki i domki": profile({ hands: 100, space: 100, eye: 75, shapes: 50 }, "Uczeń ustawia gnomki i części domków, porównując budowlę z wzorem."),
  "Goool!": profile({ plan: 100, logic: 50, eye: 50, solve: 25 }, "Uczeń analizuje ustawienie zawodników i planuje drogę piłki do bramki."),
  "Grabbit": profile({ memory: 100, strategy: 50, eye: 50, focus: 25 }, "Uczeń zapamiętuje, pod którymi liśćmi kryją się potrzebne warzywa."),
  "Gwiezdna Ucieczka": profile({ plan: 100, space: 75, solve: 50, focus: 50 }, "Uczeń przewiduje, które przesunięcia umożliwią ominięcie asteroid."),
  "Hop Do Norki": profile({ plan: 100, logic: 75, solve: 50, memory: 25 }, "Uczeń planuje kolejne skoki i zapamiętuje, które ustawienia prowadzą w ślepy zaułek."),
  "IQ Arrows": profile({ eye: 100, logic: 75, space: 50, focus: 50 }, "Uczeń porównuje kierunki strzałek po obróceniu poszczególnych części."),
  "IQ Bubbles": profile({ shapes: 100, eye: 75, space: 50, solve: 50 }, "Uczeń porównuje rozmiary i układy bąbelków, aby dopasować części do planszy."),
  "IQ Circle Deluxe": profile({ space: 100, shapes: 75, solve: 50, focus: 25 }, "Uczeń obraca elementy i sprawdza, jak wypełnić okrągłą planszę."),
  "IQ Circuit": profile({ logic: 100, plan: 75, space: 75, focus: 50 }, "Uczeń śledzi przebieg linii i tak obraca płytki, by połączyć wskazane punkty."),
  "IQ Digits": profile({ count: 100, logic: 75, solve: 75, focus: 50 }, "Uczeń dobiera sąsiadujące cyfry tak, by ich suma była zgodna ze wskazówką."),
  "IQ Fit": profile({ space: 100, shapes: 75, solve: 50, hands: 25 }, "Uczeń obraca bryły tak, aby po włożeniu do planszy utworzyły płaską powierzchnię."),
  "IQ Flow": profile({ plan: 100, space: 100, solve: 50, hands: 25 }, "Uczeń ustala kolejność wsuwania elementów od krawędzi planszy, by nie zagrodzić sobie drogi."),
  "IQ Focus": profile({ focus: 100, eye: 100, logic: 75, shapes: 50 }, "Uczeń odtwarza wzór w środkowym okienku, dopasowując również fragmenty poza nim."),
  "IQ Gears": profile({ solve: 100, logic: 75, plan: 75, space: 50 }, "Uczeń sprawdza, czy koła zębate po obu stronach planszy obracają się razem."),
  "IQ Hexagon Deluxe": profile({ shapes: 100, space: 100, focus: 50, solve: 50 }, "Uczeń rozpoznaje kąty i dopasowuje części do sześciokątnej planszy."),
  "IQ Link": profile({ space: 100, solve: 75, eye: 75, shapes: 25 }, "Uczeń sprawdza, gdzie obręcze i kulki różnych części mogą zajmować to samo pole."),
  "IQ Love": profile({ shapes: 100, space: 100, solve: 50, focus: 50 }, "Uczeń obraca kolorowe elementy tak, aby wypełniły kontur serca."),
  "IQ Matrix": profile({ logic: 100, eye: 75, shapes: 75, space: 50 }, "Uczeń korzysta ze wskazówek, aby ułożyć z dziewięciu części kwadrat o boku sześciu pól."),
  "IQ Mini": profile({ solve: 100, shapes: 50, space: 50, hands: 25 }, "Uczeń zmienia układ blokad i za każdym razem szuka nowego rozmieszczenia klocków."),
  "IQ Mini Hexpert": profile({ space: 100, solve: 75, shapes: 50, hands: 25 }, "Uczeń szuka obrotów klocków, które pozwolą ominąć blokady na sześciokątnej planszy."),
  "IQ Mini XXL": profile({ solve: 100, space: 75, plan: 50, shapes: 50 }, "Uczeń tworzy własny układ przeszkód i sprawdza, jak rozłożyć pozostałe części."),
  "IQ Noodles": profile({ space: 100, shapes: 75, eye: 75, hands: 25 }, "Uczeń porównuje zakrzywione fragmenty i dopasowuje je do wolnego miejsca."),
  "IQ Pentagon Deluxe": profile({ shapes: 100, space: 100, solve: 50, focus: 50 }, "Uczeń porównuje krawędzie figur z wolnymi miejscami na pięciokątnej planszy."),
  "IQ Perplex": profile({ space: 100, solve: 75, focus: 50, shapes: 50 }, "Uczeń sprawdza, które obroty pozwolą zmieścić wszystkie nieregularne części."),
  "IQ Puzzler Pro": profile({ space: 100, solve: 75, shapes: 75, plan: 50 }, "Uczeń przechodzi od płaskich układów do budowania kolejnych warstw piramidy."),
  "IQ Quub": profile({ space: 100, plan: 75, solve: 50, hands: 50 }, "Uczeń przewiduje, jak z tych samych części utworzyć płaski układ lub bryłę."),
  "IQ Six Pro": profile({ space: 100, shapes: 100, plan: 75, solve: 50 }, "Uczeń analizuje układ kulek na planszy i w trójwymiarowej piramidzie."),
  "IQ Square Deluxe": profile({ solve: 100, shapes: 75, space: 50, focus: 25 }, "Uczeń sprawdza różne sposoby wypełnienia kwadratu nieforemnymi elementami."),
  "IQ Stars": profile({ shapes: 100, space: 75, eye: 50, solve: 50 }, "Uczeń rozpoznaje obrócone układy gwiazd i wyszukuje pasujące wolne pola."),
  "IQ Stixx": profile({ plan: 100, space: 100, logic: 75, hands: 50 }, "Uczeń ustala, w jakiej kolejności ułożyć krzyżujące się patyczki, by ich nacięcia pasowały."),
  "IQ Twins": profile({ eye: 100, shapes: 100, space: 75, focus: 50 }, "Uczeń odróżnia klocki tego samego koloru po kątach, pod jakimi można je ułożyć."),
  "IQ Twist": profile({ logic: 100, eye: 75, space: 75, focus: 50 }, "Uczeń dobiera części z otworami do położenia i koloru kołków."),
  "IQ Waves": profile({ eye: 100, space: 75, shapes: 75, solve: 50 }, "Uczeń porównuje kierunki fal i szuka pasującego obrotu elementów."),
  "IQ XOXO": profile({ logic: 100, focus: 75, shapes: 75, eye: 50 }, "Uczeń dopasowuje klocki, pilnując naprzemiennego układu kółek i krzyżyków."),
  "Jabłko Puzzler": profile({ space: 100, solve: 75, hands: 50, plan: 50 }, "Uczeń wyobraża sobie przebieg robaczków wewnątrz jabłka i sprawdza, czy się zmieszczą."),
  "Jaś i magiczna fasola": profile({ plan: 100, space: 100, eye: 75, hands: 50 }, "Uczeń przewiduje, jak obrócą się części podczas opuszczania ich wzdłuż łodygi."),
  "Jaś i Małgosia": profile({ plan: 100, solve: 75, logic: 50, focus: 50 }, "Uczeń przewiduje, jak przesunięcia figurek zmienią drogę do wyjścia z ogrodu."),
  "Kamelot Junior": profile({ space: 100, plan: 75, solve: 50, hands: 50 }, "Uczeń buduje z klocków przejście między wieżami, dobierając wysokość i kierunek schodów."),
  "Kolorowy Kod": profile({ eye: 100, plan: 100, shapes: 75, space: 50 }, "Uczeń ustala, które figury trzeba położyć na wierzchu, by odtworzyć podany wzór."),
  "Kopalnia Złota": profile({ plan: 100, logic: 75, solve: 50, space: 50 }, "Uczeń rozstawia drabiny tak, by na trasie dało się zebrać wszystkie samorodki."),
  "Kotełki": profile({ plan: 100, solve: 75, logic: 50, space: 50 }, "Uczeń przewiduje, jak przesunięcie kartonu wpłynie na miejsce dla pozostałych kotów."),
  "Kości Pamięci": profile({ logic: 100, count: 75, memory: 75, focus: 50 }, "Uczeń porównuje ścianki kostek ze wzorem i sprawdza sumy oczek wskazane przez strzałki."),
  "Królewna Śnieżka": profile({ logic: 100, eye: 75, focus: 75, memory: 25 }, "Uczeń łączy wskazówki, aby ustalić miejsca postaci w domku."),
  "Królicza Norka": profile({ space: 100, shapes: 75, logic: 50, eye: 50 }, "Uczeń dobiera części norki, żeby dla każdego zwierzęcia znalazło się miejsce."),
  "Króliczek": profile({ space: 100, eye: 75, hands: 75, shapes: 25 }, "Uczeń ustawia królika względem klocków, aby z przodu widzieć to samo co na ilustracji."),
  "Kubik": profile({ space: 100, hands: 100, solve: 75, shapes: 25 }, "Uczeń zgina części i przewiduje, jak połączyć je w sześcian."),
  "Kulki do Kwadratu": profile({ space: 100, shapes: 75, solve: 50, focus: 50 }, "Uczeń obraca grupy kulek i porównuje ich kształt z pozostałym miejscem."),
  "Kwadrylion": profile({ solve: 100, space: 75, shapes: 75, plan: 25 }, "Uczeń zmienia położenie magnetycznych płytek i szuka rozwiązania dla nowej planszy."),
  "Logic Lane": profile({ logic: 100, eye: 75, space: 75, shapes: 50 }, "Uczeń porównuje kominy, okna i fundamenty, by dopasować części domów."),
  "Love Puzzle": profile({ shapes: 100, space: 100, solve: 50, hands: 25 }, "Uczeń wyszukuje fragmenty pasujące do krawędzi serca i wypełnia jego środek."),
  "Magiczny Las": profile({ logic: 100, plan: 75, space: 50, focus: 50 }, "Uczeń sprawdza, czy każda ścieżka prowadzi od właściwej postaci do jej przedmiotu."),
  "Misie w Lesie": profile({ plan: 100, space: 75, solve: 50, eye: 50 }, "Uczeń przewiduje, które drogi otworzą się po obróceniu drzew."),
  "Mądry Zamek": profile({ space: 100, eye: 75, shapes: 75, hands: 50 }, "Uczeń porównuje widok zamku z ilustracją i ustala, które klocki są częściowo zasłonięte."),
  "Na Plaży": profile({ plan: 100, solve: 50, eye: 50, focus: 25 }, "Uczeń wyznacza drogę przez plażę, uwzględniając położenie wszystkich zabawek."),
  "Owieczki": profile({ count: 100, logic: 100, space: 50, eye: 50 }, "Uczeń przelicza owce i sprawdza, czy na każdej wyspie znajduje się właściwe stado."),
  "Parada Pingwinów": profile({ logic: 100, space: 75, eye: 50, shapes: 50 }, "Uczeń układa części tak, aby pingwiny utworzyły jeden nieprzerwany rząd."),
  "Park Safari Jr": profile({ eye: 100, space: 75, plan: 75, hands: 50 }, "Uczeń porównuje pozycje zwierząt ze zdjęciem i ustala, jak je przesunąć."),
  "Parking Puzzler": profile({ logic: 100, eye: 75, space: 50, focus: 50 }, "Uczeń łączy wskazówki o kolorach i położeniu samochodów, by znaleźć ich miejsca na parkingu."),
  "Pingwiny na Lodzie": profile({ space: 100, shapes: 75, solve: 75, hands: 50 }, "Uczeń zmienia kształt kry, dopasowując jednocześnie położenie pingwinów."),
  "Pingwiny Wesoła Gromadka": profile({ strategy: 100, plan: 100, eye: 50, logic: 50 }, "Uczeń zbliża swoje pingwiny do siebie i przewiduje, jak utrudnić ruch rywalowi."),
  "Pingwiny – Zabawa w Basenie": profile({ space: 100, shapes: 75, logic: 50, focus: 50 }, "Uczeń dopasowuje grupy pingwinów do wyznaczonych miejsc w basenie."),
  "Piraci w Morzu Ognia": profile({ logic: 100, plan: 75, eye: 50, space: 50 }, "Uczeń ustawia statki i sprawdza, które z nich znajdą się na linii strzału."),
  "Plug & Play Ball": profile({ space: 100, hands: 75, shapes: 75, solve: 50 }, "Uczeń dopasowuje elementy do zakrzywionej powierzchni piłki bez zmiany pozycji startowej."),
  "Plug & Play Puzzler": profile({ space: 100, hands: 75, solve: 75, shapes: 50 }, "Uczeń obraca kolorowe części tak, aby pasowały do przestrzennej ramki."),
  "Potwory – Zabawa w Chowanego": profile({ eye: 100, logic: 75, focus: 75, shapes: 50 }, "Uczeń porównuje widoczne stwory z kartą i zasłania te, których nie powinno być widać."),
  "Psiaki na Spacerze": profile({ logic: 100, space: 75, plan: 50, eye: 50 }, "Uczeń rozkłada smycze i sprawdza, czy ich przebieg pasuje do ustawienia zwierząt."),
  "Ptasie Figle": profile({ logic: 100, eye: 50, hands: 50, focus: 50 }, "Uczeń analizuje wskazówki i rozmieszcza ptaki na gałęziach."),
  "Rafa Koralowa": profile({ eye: 100, logic: 75, focus: 75, shapes: 50 }, "Uczeń układa płytki tak, by odkryć tylko te zwierzęta, które pokazano w zadaniu."),
  "Reverso": profile({ space: 100, solve: 75, focus: 75, hands: 50 }, "Uczeń sprawdza, jak ułożenie klocka z jednej strony wpływa na wolne pola po drugiej."),
  "Robaczki": profile({ eye: 100, logic: 50, shapes: 50, focus: 25 }, "Uczeń wyszukuje robaczki z ilustracji i ukrywa pozostałe za płytkami."),
  "Rozgryź to!": profile({ hands: 100, space: 100, shapes: 75, solve: 50 }, "Uczeń wygina części gąsienic, aby wszystkie zmieściły się w jabłku."),
  "SMART Pieseł": profile({ plan: 100, logic: 75, solve: 50, space: 50 }, "Uczeń projektuje tor, po którym pies pokona przeszkody w zadanym porządku."),
  "Smoczy Ogień": profile({ strategy: 100, plan: 100, space: 75, logic: 50 }, "Uczeń planuje rozbudowę osady i dostosowuje kolejne ruchy do decyzji rywali."),
  "Spadające Gwiazdy": profile({ eye: 100, space: 75, logic: 75, focus: 50 }, "Uczeń śledzi zmiany koloru i położenia gwiazd po obróceniu elementów."),
  "Strachy na Lachy": profile({ plan: 100, space: 75, solve: 50, memory: 25 }, "Uczeń przesuwa i obraca części, pamiętając, które drogi ucieczki były zablokowane."),
  "Tajemnice Świątyni": profile({ solve: 100, plan: 100, space: 50, focus: 50 }, "Uczeń szuka przejścia przez korytarze i zmienia trasę, gdy natrafi na przeszkodę."),
  "Tajemnicza Wyspa": profile({ logic: 100, space: 75, solve: 75, eye: 50 }, "Uczeń porównuje wskazówki z mapą i ustala, jak rozłożyć fragmenty wyspy."),
  "Take Off": profile({ eye: 100, logic: 75, space: 50, focus: 50 }, "Uczeń sprawdza jednocześnie położenie samolotów i kierunek ich lotu."),
  "Trzy Bałwanki": profile({ plan: 100, space: 75, logic: 50, solve: 50 }, "Uczeń przewiduje, w jakiej kolejności toczyć kule, by powstały bałwanki."),
  "Trzy Małe Świnki": profile({ logic: 100, space: 75, eye: 75, hands: 50 }, "Uczeń rozmieszcza domki tak, aby w zależności od zadania świnki były w środku lub na zewnątrz."),
  "Ucieczka z Atlantydy": profile({ plan: 100, solve: 75, space: 50, focus: 50 }, "Uczeń przewiduje, które przesunięcia otworzą przejście między komnatami."),
  "Ucieczka z lochu": profile({ solve: 100, plan: 100, logic: 50, memory: 25 }, "Uczeń sprawdza możliwe drogi wyjścia i zapamiętuje, które korytarze już wypróbował."),
  "Wiewiórki Atakują!": profile({ plan: 100, solve: 75, logic: 50, focus: 50 }, "Uczeń planuje kolejność przesuwania wiewiórek tak, by orzechy wpadły do otworów."),
  "Wilk i 7 Koźlątek": profile({ logic: 100, shapes: 75, eye: 75, hands: 50 }, "Uczeń porównuje wielkość kryjówek i dobiera je do koźlątek."),
  "Wyścigłówki": profile({ logic: 100, eye: 75, space: 50, focus: 50 }, "Uczeń korzysta ze wskazówek, aby ustalić pozycje samochodów na torze."),
  "Zgrane Rybki": profile({ shapes: 100, logic: 50, eye: 50, hands: 25 }, "Uczeń porównuje rozmiary rybek i ustawia je według wielkości."),
  "ZigZag Puzzler": profile({ space: 100, shapes: 75, solve: 75, hands: 50 }, "Uczeń dobiera obroty klocków do układu zygzaków lub kolejnych pięter piramidy."),
  "Zwierzaki Na Wsi": profile({ logic: 100, plan: 75, space: 75, solve: 50 }, "Uczeń rozdziela gatunki płotami i sprawdza, czy zwierzęta mają dostęp do wody."),
  "Zwinne Delfinki": profile({ logic: 100, eye: 75, space: 50, focus: 50 }, "Uczeń wnioskuje z ilustracji, gdzie umieścić płytki z delfinami."),
  "Łowcy Duchów": profile({ eye: 100, logic: 75, space: 75, focus: 50 }, "Uczeń porównuje kierunki promieni latarek, aby oświetlić wszystkie duchy."),
  "Śpiąca Królewna": profile({ plan: 100, solve: 75, eye: 50, space: 50 }, "Uczeń szuka drogi przez labirynt i sprawdza, które przejścia pozostają otwarte."),
  "Żabki": profile({ strategy: 100, plan: 100, logic: 75, eye: 50 }, "Uczeń przewiduje ruchy innych graczy, planując skoki swojej drużyny przez staw."),
  "Żółwim Tempem": profile({ plan: 100, logic: 75, solve: 50, eye: 50 }, "Uczeń dobiera kolejność ruchów tak, aby zwierzęta dotarły do przekąsek we właściwych kolorach.")
};

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ł", "l")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function buildIndex(catalog) {
  return catalog.map(game => {
    const { scores, task } = profiles[game.title] || { scores: {}, task: "" };
    const search = normalize([game.title, ...(game.aliases || [])].join(" "));
    return { ...game, search, scores, task };
  });
}

function rankGames(games, skill, query) {
  const words = normalize(query).split(" ");
  return games.filter(game => (!skill || game.scores[skill]) && words.every(word => game.search.includes(word)))
    .sort((a, b) => (b.scores[skill] || 0) - (a.scores[skill] || 0) || a.title.localeCompare(b.title, "pl"));
}

if (typeof module !== "undefined") module.exports = { profiles, skills, buildIndex, rankGames };
