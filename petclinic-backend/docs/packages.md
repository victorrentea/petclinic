# Java packages and their dependencies

Validated by `PackagesArchTest`: each box label is an ArchUnit package pattern, the set of
boxes must match the subpackages of `victor.training.petclinic` exactly, and every
cross-package dependency in code must be an arrow here. A cycle is drawn as one `<-->` line,
which the test reads as the two directed dependencies.

```mermaid
flowchart TB
    rest["..rest"]
    mcp["..mcp"]
    rest_error["..rest.error"]
    security["..security"]
    mapper["..mapper"]
    repository["..repository"]
    notification["..notification"]
    rest_dto["..rest.dto"]
    domain["..domain"]

    repository --> domain
    mapper --> domain
    mapper --> rest_dto
    rest --> domain
    rest --> repository
    rest --> mapper
    rest --> rest_dto
    rest --> notification
    mcp --> domain
    mcp --> repository

    classDef default fill:#ECEFF1,stroke:#546E7A,color:#263238
    linkStyle default stroke:#78909C
```
