# Debugging a Filament panel

A Filament panel is a Livewire application: every resource page, widget and relation manager is
a Livewire component, and a table's filters or a form's fields are its state. This guide shows
what Wireprobe reads on one: the components of a page, what a table filter sends, a form before
it is saved, and the queries behind a page.

Every label below is what the panel shows. The numbers come from
[Filament's demo application](https://github.com/filamentphp/demo) (Filament 5.12.3, Livewire
4.4.10, Laravel 13, PHP 8.4, SQLite), each from one request. The demo seeds its data at random,
so yours will differ.

The Components, Events, Timeline and Requests tabs need only the browser extension. The Server
tab, and the server figures inside a request, come from this package.

## Running the demo

You need PHP 8.4, Composer and Node.js, and a browser with
[the Wireprobe extension](https://github.com/wireprobe/wireprobe/blob/main/docs/installation.md).

```bash
git clone https://github.com/filamentphp/demo filament-demo
cd filament-demo
composer install
composer setup                               # key, SQLite database, seed
npm install && npm run build                 # the panel's theme
composer require --dev wireprobe/companion
php artisan serve
```

Open the address `php artisan serve` prints and sign in with the account the form offers. Go to
**Orders**, open DevTools and choose the **Wireprobe** panel.

The companion needs no configuration here: in the `local` environment it measures every
request. `php artisan wireprobe:status` says what it will do.

## 1. A page is several components

The **Components** tab lists six on the Orders page. Turn on **Highlight all** and each is
outlined and named on the page:

![Filament's Orders page with Highlight all on: the sidebar, the global search, the notifications, the list page and its stats widget outlined and named](../images/guides/filament-highlight.webp)

Filament registers its components by class, so a component's name is its class name:
`App\Filament\Resources\Shop\Orders\Pages\ListOrders` is the list page, with the `OrderStats`
widget inside it. The sidebar, the global search and the two notification components belong to
the panel and are on every page.

Pick the list page and its **State** is the table: `tableSearch`, `tableSort`, `tableFilters`,
`tableGrouping`, `activeTab`, the paginator. These are the properties a search, a sort or a
filter changes.

![The Components tab with the Orders list page selected: its 31 properties, the table's search, sort, filters and active tab among them](../images/guides/filament-components.webp)

The **Alpine** tab beside State lists the Alpine scopes inside the component, 47 on this page.

## 2. What a table filter sends

Open the table's filters, set **Created from** and press **Apply**. The **Requests** tab gets a
row, `applyTableFilters()`:

![The Requests tab on the filter's request: the update it sent, the method it called, the two components it carried and the size of what came back](../images/guides/filament-request.webp)

- **Sent**: one update, `tableDeferredFilters.created_at.created_from = "2026-12-01"`, and one
  call, `applyTableFilters()`. Filament keeps a filter you are still editing in
  `tableDeferredFilters` and copies it to `tableFilters` when you apply it. The **Changes**
  sub-tab shows both properties changed and the other 29 as they were.
- **Two components in this request**: the list page and the stats widget, which follows the
  table's filters.
- **Received 271 KB** for 5.3 KB sent. The list page's line says where it went: *245 KB HTML ·
  90 % of the response*. A Filament table comes back whole on each interaction, so the *large
  payload* mark (100 KB in either direction) is on most table requests. It is the size, not a
  fault.
- **Server 57 ms** of 117 ms in total, and 12 queries. The list page took 32.23 ms: Render
  24.06, View 23.66 inside it, and its 5 queries 1.42 ms of that. The time went to rendering
  the table's Blade views, not to the database.

The request's **Server** sub-tab has the same phases one per line. The
[Performance guide](performance.md) explains them.

## 3. A form before it is saved

Open a customer and change the name. Nothing is sent: Filament binds a field with a deferred
`wire:model`, here `data.name`, and Livewire holds the value in the browser until a request
carries it.

The Components tab shows that value. The edit page keeps the form in `data`, and the changed
field is marked `~`, with *1 uncommitted value* above the list:

![The edit page's state: the data object open, its name field marked as uncommitted](../images/guides/filament-form.webp)

Press **Save changes** and the value goes with the `save()` request, where the Requests tab
shows it under Updates. A field made `->live()` sends on its own instead, and each of those
requests is a row.

## 4. The queries behind a page

The **Server** tab has one row per response the companion measured. For the Orders page that is
the page load and three requests the page makes by itself right after it. The page load: 57.83
ms, 13 queries taking 1.50 ms.

![The Server tab on the page load: the queries of the list page, and the sidebar's six counts with the file and line of each](../images/guides/filament-queries.webp)

The Queries view groups them by component:

- **The list page, 5 rows**: the count for the paginator, the ten orders, their customers in
  one `where "id" in (…)` (the relation is eager-loaded), and two sums for the column
  summaries. They name no file: an origin is the nearest file outside `vendor/`, and these are
  built in Filament's own code.
- **The sidebar, 6 rows**: one count per navigation badge, each with its origin, such as
  `app/Filament/Resources/Shop/Orders/OrderResource.php:113`, the resource's
  `getNavigationBadge()`. They run on every page of the panel.
- **Outside components**: the signed-in user.

The three requests after the load are the parts Filament defers. Two are named `__lazyLoad(…)`
in the Requests tab: a lazy component mounting, here the stats widget and the notifications.
Pick one and its Overview lists what the component is mounted with under **Mount parameters**:
for the stats widget, the table's filters, search and page.

The third, `callSchemaComponentMethod("content.resourceTabs", "getLazyLoadedTabBadges", {})`,
fills the badges of the tabs above the table. Pick it in the Requests tab and open its
**Server** sub-tab, or pick the **update** row of `…\Pages\ListOrders` in the Server tab, then
**Queries**:

![The tab badges' request: one count statement run five times with five values, labelled N+1 suspected, and its origin in ListOrders.php](../images/guides/filament-badges.webp)

One statement ran five times with five values, so the row is labelled *N+1 suspected — same
query, 5 different values (threshold 5)*. Its origin, `ListOrders.php:38`, is a tab's badge in
`getTabs()`: each tab counts its own orders. The label states a pattern, not a verdict. Here
the five counts take 0.24 ms together, and `lazyLoadedBadge()` has already moved them out of
the page load. On a table of millions of rows the same row would be the first place to look.
The [Queries guide](queries.md) covers every label.

Filament moves between pages with `wire:navigate`, and the Server tab keeps its list across
those visits. Each page you visit adds a **navigation** row with its address: the Customers
list here was 20 queries, a customer's edit page 9.

## What to expect on a Filament panel

- **Component names are long.** A row too narrow for one cuts the namespace and keeps the class
  name, as in `App\Filament\Re…\ListOrders`. The tooltip has the name in full.
- **`statement withheld · table notifications`** on the notifications component: the companion
  does not send statements on the framework's own tables.
  [What is sent](../what-is-sent.md) lists them.
- **A `$refresh()` request every 30 seconds** is the notifications component polling.
- **The demo ships Laravel Debugbar,** which is on in the `local` environment. The numbers
  here were taken with `DEBUGBAR_ENABLED=false` in `.env`.
