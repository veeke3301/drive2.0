# DRIVE 2.0 · источники ресурсов

## Звук машин и шин в HTML 0.9.5

[Авторы, исходные записи и лицензии](web/audio/CREDITS.txt) · [Файлы и контрольные суммы](web/audio/SOURCES.json) · [Engine Sound Generator, MIT](web/audio/vendor/LICENSE)

Десять записей Freesound по CC0 1.0 и CC BY 3.0/4.0 использованы фрагментами. При обработке изменены тон, фильтры, фаза и границы циклов, добавлена модель двигателя. Подробности в [описании звука](web/audio/README.md). При распространении сохраняйте авторство, ссылки на лицензии и описание изменений. Сборщик добавляет их в титры HTML. Эти условия относятся к указанным материалам.

## BMW X5 E53 и гараж 0.9.1

* [BMW X5 E53 RESTYLING | High Quality](https://sketchfab.com/3d-models/bmw-x5-e53-restyling-high-quality-1dfdb422f05d44b287e332bec4311c50) — [takeover](https://sketchfab.com/takeoverteam), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Чёрная машина, салон и колёса.
* [BMW X5 (E53)](https://sketchfab.com/3d-models/bmw-x5-e53-996ef8c41d324846b5b8cfd3ff8c7031) — [GT Cars: Hyperspeed](https://sketchfab.com/Car2022), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Использована текстура задних фонарей.

Источник сведений — метаданные двух переданных автором игры GLB. Для DRIVE объединены детали по материалам, преобразованы координаты, подготовлены подвижные узлы, изменены материалы и UV родных рассеивателей. Фото гаража отрисованы на основе тех же четырёх игровых моделей. Авторство прежних моделей см. в титрах web/main.html.

## BMW M5 Competition 2020

[2020 BMW M5 Competition](https://sketchfab.com/3d-models/2020-bmw-m5-competition-6ef16e31bb474d53a4cbac6ec6c10a2f) — [mdobby26](https://sketchfab.com/mdobby26), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Авторство и условия указаны в метаданных glTF и [реестре производной версии](https://github.com/tuanminh2409bn/xeoto/blob/9491adf3e8a4c796ab5466d31d5fd03fca393693/docs/model-sources.md). Страница Sketchfab из облака недоступна.

[Полученный GLB](https://raw.githubusercontent.com/tuanminh2409bn/xeoto/9491adf3e8a4c796ab5466d31d5fd03fca393693/public/models/licensed/bmw-m5.glb) с SHA-256 `d0ba19f69da0403604be0c9b470da657f375a723daa46f853780aa28c5e26085` подготовлен DEV.ONE. Изменены нормали, уменьшен атлас и удалены проблемные карты материала. В DRIVE изменены масштаб и оси, разделены окна, оптика, тормоза и колёса, исправлены нормали и UV, добавлены новые материалы и анимация. [Проверка геометрии](godot/models/AUDIT.md). Модифицированный экстерьер распространяется на условиях CC BY 4.0. Интерьер разработан отдельно и является приближением. Лицензия на модель не предоставляет прав на товарные знаки. Аффилированность с BMW не заявляется.

Модель RES1N исключена из-за признаков принадлежности материалов сторонней игре. Ресурсы BeamNG.drive, CSR Racing 2 и других игр не включались в проект Godot.

## Окружение и звук

В каталоге godot/surfaces использованы копии текстур Poly Haven из assets этого репозитория, см. NOTICE.txt. [Asphalt 02](https://polyhaven.com/a/asphalt_02) и [Stony Dirt Path](https://polyhaven.com/a/stony_dirt_path) — диффузные карты и нормали OpenGL под [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Студийная HDR-панорама генерируется кодом в garage.gd. Превью и снимки сделаны в Godot. Аудио двигателя, шин и ветра синтезируется в engine.gd без сторонних записей.

## Движок и архив

[Godot Engine](https://godotengine.org/license/) — MIT, см. [уведомления о сторонних компонентах](https://github.com/godotengine/godot/blob/4.8-stable/COPYRIGHT.txt). Старый веб-проект сохраняет NOTICE.txt. Вложение Garage 0.7.0 хранится в legacy со встроенными уведомлениями отдельно от Android-экспорта.

## Проверка альтернатив BMW в 0.8.3

В APK остаётся ранее адаптированный кузов [mdobby26](https://sketchfab.com/3d-models/2020-bmw-m5-competition-6ef16e31bb474d53a4cbac6ec6c10a2f), CC BY 4.0. Нового автомобильного ресурса в этой версии нет. Салон по-прежнему отдельный и приближённый. Дополнительная проверка проведена по метаданным glTF, доступным репозиториям и их описаниям. Прямой доступ к каталогам Sketchfab, CGTrader, TurboSquid, BlenderKit и Free3D был ограничен сетевым шлюзом.

| Кандидат | Почему не включён |
| --- | --- |
| [RES1N, M5 F90](https://sketchfab.com/3d-models/bmw-m5-f90-5478e978bd634337adc8e3dc413fbfa3) | Метка CC BY 4.0 сочетается с именами узлов и материалов сторонней игры, в частности BMW_M5CompetitionReward_2019InteriorA. Право на распространение оригинала не подтверждено. |
| [OUTPISTON, 2018 M5](https://sketchfab.com/3d-models/2018-bmw-m5-f90-7e76fd2d8b6d4d29b3da2b87936f826d) и [Outlaw Games, 2018 M5](https://sketchfab.com/3d-models/2018-bmw-m5-30fa0c4408bc43be8c3a67c51fcc6184) | В метаданных CC BY-NC-SA 4.0 и CC BY-NC 4.0 соответственно. Происхождение геометрии, точная версия Competition и комплектность интерьера не подтверждены. |
| [Blender-сцена chernyatin](https://github.com/chernyatin/bmw-m5-f90-blender) | Разрешение на распространение в игре не найдено. |
| [M5 CS, Rem](https://github.com/pprv159-a11y/Rem) | Другой вариант M5. MIT относится к коду сайта, автор и лицензия самой модели не указаны. |

Права на упомянутые альтернативы не предполагаются. В репозитории VEKTRA и APK эти модели отсутствуют. Исходные кадры Johnson Valley и запись экрана владельца не поставляются с игрой.

## Поиск отдельного салона

Поиск расширен на F90 до рестайлинга, LCI, обычную M5, M5 CS и отдельные узлы салона. Проверены доступные метаданные Sketchfab в файлах GLB и каталоги на GitHub. Шлюз вернул 403 при запросах страниц Sketchfab, CGTrader, BlenderKit, Printables и TurboSquid. Подтверждённых платных предложений с подходящими условиями нет. Цены на страницах маркетплейсов не проверены. Стоимость полученных для проверки открытых копий — 0 ₽. Новых моделей в APK нет.

| Вариант | Доступность и лицензия | Проверка салона |
| --- | --- | --- |
| [BMW M5 CS, Nieve5677](https://sketchfab.com/3d-models/bmw-m5-cs-61dc0aaac13b44eca214642c5a866fde) | Копия на GitHub за 0 ₽. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) разрешает адаптацию и распространение с указанием авторства, изменений и лицензии. | [Примерили к кузову VEKTRA](docs/0.8.3/fit/README.md). Торпеда без приборов и управляющих элементов, изображения отсутствуют. |
| [M5 F90 2018, OUTPISTON](https://sketchfab.com/3d-models/2018-bmw-m5-f90-7e76fd2d8b6d4d29b3da2b87936f826d) | Метаданные получены без оплаты. [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Допускается только некоммерческое использование. Производные материалы требуют совместимой лицензии на тех же условиях. | В проверенной версии узел INTERIOR содержит 2 238 треугольников, STEERING_WHEEL — 518. Происхождение и полнота деталей для вида из салона не подтверждены. |
| [2018 BMW M5, Outlaw Games](https://sketchfab.com/3d-models/2018-bmw-m5-30fa0c4408bc43be8c3a67c51fcc6184) | Метаданные получены без оплаты. [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). | Есть отдельный руль. Имена узлов BMW_M5CSRewardRecycled дают основания перепроверить права на исходные детали. |
| [M5 F90, RES1N](https://sketchfab.com/3d-models/bmw-m5-f90-5478e978bd634337adc8e3dc413fbfa3) и [F90, Casacade Models](https://sketchfab.com/3d-models/bmw-f90-m5-competiton-faa2f929aa4142559109b9f94da4e11d) | Копии без оплаты, обе помечены CC BY 4.0. | У двух версий по 130 сеток и 259 936 треугольников, совпадают специфичные имена материалов. Отделение салона не снимает вопрос об исходных правах. |
| [M5 CS, fvrenbld](https://sketchfab.com/3d-models/8f74fb3420e24213aaeea33dc99450a3) | По [стороннему каталогу](https://github.com/G4G4N/knowyourcar/blob/be245f73e8ef585c3cf9badc51a2c55a4de7cd22/MODEL_SOURCES.md) CC Attribution. Цена, версия лицензии и скачивание напрямую не подтверждены. | В каталоге указано около 306 тыс. граней. Геометрия салона не проверена. |
| [M5 The Carbon Storm, Echoo](https://sketchfab.com/3d-models/bmw-m5-the-carbon-storm-7e3b3c92754c4f93b6482297b81a2016) | [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/), цена не подтверждена. | Распространение переделанного интерьера по такой лицензии не допускается. |

Нулевой бюджет сам по себе не доказывает некоммерческий характер проекта. Для любого донора требуется проверить полномочия автора. Данные об авторских правах на файлы не дают лицензии на товарные знаки BMW.

## 0.8.4 · файлы владельца

Некоммерческий тест VEKTRA. Источники и обозначения лицензий взяты из asset.extras полученных GLB. Для всех моделей VEKTRA задаёт масштаб, привязки осей, тормозов, окраски, зеркал и камер. Оригинальные GLB сохранены без редактирования. Сборка с локальным пакетом встраивает эти GLB в APK. В чистом клоне без пакета остаётся импорт в настройках. Отдельные исходные GLB в публичный Git не включены. Изменения в 0.8.4 затрагивают отображение обивки, остекления, отражений и приборов, в том числе показаний на дисплее CLK.

| Модель, автор и источник | Указанная лицензия | Особенности |
|---|---|---|
| [2018 BMW M5 F90 · Res1n](https://sketchfab.com/3d-models/2018-bmw-m5-f90-5478e978bd634337adc8e3dc413fbfa3) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Скрыта вырожденная полоса подсветки №95. Для публичной перепубликации проверить происхождение материалов Reward. |
| [BMW M5 CS · fvrenbld](https://sketchfab.com/3d-models/bmw-m5-cs-f90-8f74fb3420e24213aaeea33dc99450a3) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | В исходнике 89 материалов без растровых текстур. |
| [BMW E36 318ti · Nothing Software](https://sketchfab.com/3d-models/bmw-e36-318ti-f1097224b2c240e3903b20ec46d471b5) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | Только некоммерческое использование. Разные UV металлического покрытия и базового цвета частично не поддерживаются импортёром Godot. |
| [2002 Mercedes-Benz CLK DTM · Dave Love SketchFab](https://sketchfab.com/3d-models/2002-mercedes-benz-clk-dtm-a095d33caeee45a0be3d7042f5d6ca70) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Сохранена ливрея. Перед распространением уточнить источник элементов R8LMP. |

Встроенные отметки лицензий не подтверждают права на сторонние элементы и товарные знаки. Платные услуги не использовались.

## Димитровград · версия 0.8.3

Дороги, контуры домов, участки зелёных насаждений, названия улиц и железная дорога © [участники OpenStreetMap](https://www.openstreetmap.org/copyright). Выборка через [Overpass API](https://overpass-api.de/). Производная база геоданных [web/city.json](https://github.com/veeke3301/drive2.0/blob/main/web/city.json) доступна под [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Скачать базу](https://raw.githubusercontent.com/veeke3301/drive2.0/main/web/city.json). Границы, классификация и ширина улиц, этажность при отсутствии данных, траектория трафика и перекрытия адаптированы для игры.

Высоты — [Terrain Tiles by Mapzen](https://registry.opendata.aws/terrain-tiles/), Skadi N54E049, [источники и атрибуция](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Для этой местности использованы общедоступные высоты SRTM (NASA, USGS). В игре применяется сглаженная сетка с шагом 60 м и условным нулём. Пиксели, подписи и графика из снимка 2ГИС в игру не включены. Текстуры фасадов и знаков создаются в браузере. Строительные площадки на границе вымышлены. Карта служит для игры, не для навигации.

## Димитровград · дополнение 0.8.4

Адреса, контуры парковок и площадок, пути, остановки, точки переходов и светофоров, направления и граф дорог © [участники OpenStreetMap](https://www.openstreetmap.org/copyright). Производная база [web/city-extra.json](https://raw.githubusercontent.com/veeke3301/drive2.0/main/web/city-extra.json) распространяется под [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Код подготовки данных](web/city-extra.py). Оформление адресных знаков, светофоров, дворов и износ дорог созданы программно. [Панорама перекрёстка проспекта Ленина и ул. Гончарова](https://yandex.com/maps/11155/dimitrovgrad/?panorama%5Bpoint%5D=49.549104%2C54.227858&panorama%5Bdirection%5D=45%2C-15) использована для визуальной сверки. Фотографии и тайлы Яндекса не включены.
