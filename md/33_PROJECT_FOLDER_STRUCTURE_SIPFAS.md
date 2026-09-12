# Project Folder Structure SIPFAS

## Tujuan
Menjaga project mudah dipahami dan tidak mencampur UI, business logic, database, dan infrastructure.

## Contoh Struktur Next.js Full Stack

```text
sipfas/
  src/
    app/
      (public)/
      (citizen)/
      admin/
      officer/
      supervisor/
      api/
    components/
      ui/
      forms/
      reports/
      maps/
      dashboard/
    features/
      auth/
      reporting/
      assignment/
      verification/
      notification/
    server/
      modules/
        auth/
        reports/
        routing/
        assignments/
        sla/
        verification/
        notifications/
        audit/
      policies/
      jobs/
      storage/
      db/
    lib/
      validation/
      format/
      constants/
      logger/
    types/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  tests/
    unit/
    integration/
    e2e/
  public/
  docs/
  scripts/
  .env.example
  AGENTS.md
  SKILL.md
```

## app
Hanya routing, layout, page composition, dan server/client boundary.

Jangan menaruh seluruh domain logic di page.

## components
`ui`:
komponen generic.

`reports`:
komponen domain report.

`maps`:
map picker dan map display.

## features
Logic client yang spesifik fitur:
form state, query hooks, view model.

## server/modules
Setiap modul dapat memiliki:
- service
- repository
- schema
- DTO
- domain helper
- test

Contoh:
```text
reports/
  report.service.ts
  report.repository.ts
  report.schema.ts
  report.dto.ts
  report.state-machine.ts
```

## policies
Authorization policy reusable.

## jobs
- overdue job
- cleanup upload
- token cleanup

## storage
Adapter object storage.

## lib
Utility umum.
Jangan masukkan business logic kompleks ke `utils.ts`.

## tests
Pisahkan jenis test.

## docs
Masukkan seluruh MD requirement.

## Naming
Gunakan domain name, bukan:
`helpers2.ts`, `misc.ts`, `newService.ts`.

## Dependency Direction
UI boleh memanggil application/service melalui API/server action.
Repository tidak boleh mengimpor UI.
Domain tidak bergantung pada framework UI.
