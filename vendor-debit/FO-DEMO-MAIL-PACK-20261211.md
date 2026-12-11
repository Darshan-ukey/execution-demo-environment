# Front Office demo mail pack — chat-aligned

Use the configured PM/GTM sender and demo inbox. Subject references identify the retained demo program/context; required business facts are in the body. System company/revision/type are not extra required mail fields. Attach the supporting dummy PDF. LC-S05 intentionally omits the pricing basis; reply on the same thread with `basis: 100`. RETURN is existing source context, not a new discount load.

## LC-S01 — Delta program · clean recovery

Subject: Load PRG-AST-1

Attachment: APP-AST-1.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: DELTA
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-1
approval: APP-AST-1
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-1
approved: 100
rate: 10

Line L1: SKU-AST-1 | reseller R-AST-01 | quantity 100 | currency USD | base 100 | funding 10

Please request any missing details before loading.
PM / GTM
```

## LC-S02 — New cost · completeness check

Subject: Load PRG-AST-2

Attachment: APP-AST-2.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: NEW_COST
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-2
approval: APP-AST-2
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-2
approved: 40
base: 100
net: 92

Line L1: SKU-AST-2 | reseller R-AST-01 | quantity 20 | currency USD | base 100 | funding 8
Line L2: SKU-AST-2-B | reseller R-AST-01 | quantity 20 | currency USD | base 100 | funding 8

Please request any missing details before loading.
PM / GTM
```

## LC-S03 — Percentage · correct price basis

Subject: Load PRG-AST-3

Attachment: APP-AST-3.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: PERCENT
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-3
approval: APP-AST-3
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-3
approved: 60
base: 95
percent: 15
basis: 100

Line L1: SKU-AST-3 | reseller R-AST-01 | quantity 60 | currency USD | base 95 | funding 10

Please request any missing details before loading.
PM / GTM
```

## LC-S04 — Amendment · cumulative quantity

Subject: Load PRG-AST-4

Attachment: APP-AST-4.pdf

```text
Hello Vendor Debit team,

Please amend the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: DELTA
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-4
approval: APP-AST-4
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-4
approved: 4
rate: 126
salesOrder: SO-AST-LC-S04
prior: 2
add: 2

Line L1: SKU-AST-4 | reseller R-AST-01 | quantity 4 | currency USD | base 300 | funding 126

Please request any missing details before loading.
PM / GTM
```

## LC-S05 — Clarification · reply and resume

Subject: Load PRG-AST-5

Attachment: APP-AST-5.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: PERCENT
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-5
approval: APP-AST-5
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-5
approved: 100
base: 95
percent: 15

Line L1: SKU-AST-5 | reseller R-AST-01 | quantity 100 | currency USD | base 95 | funding 10

Please request any missing details before loading.
PM / GTM
```

## LC-S06 — Claim repair · omitted source line

Subject: Load PRG-AST-6

Attachment: APP-AST-6.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: DELTA
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-6
approval: APP-AST-6
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-6
approved: 50
rate: 10

Line L1: SKU-AST-6 | reseller R-AST-01 | quantity 50 | currency USD | base 100 | funding 10

Please request any missing details before loading.
PM / GTM
```

## LC-S07 — Grouping · prevent duplicate claim

Subject: Load PRG-AST-7

Attachment: APP-AST-7.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: DELTA
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-7
approval: APP-AST-7
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-7
approved: 50
rate: 10

Line L1: SKU-AST-7 | reseller R-AST-01 | quantity 50 | currency USD | base 100 | funding 10

Please request any missing details before loading.
PM / GTM
```

## LC-S08 — Short credit · Front Office correction

Subject: Load PRG-AST-8

Attachment: APP-AST-8.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: DELTA
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-8
approval: APP-AST-8
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-8
approved: 60
rate: 12

Line L1: SKU-AST-8 | reseller R-AST-01 | quantity 60 | currency USD | base 100 | funding 12

Please request any missing details before loading.
PM / GTM
```

## LC-S09 — Credit allocation · wait for AP

Subject: Load PRG-AST-9

Attachment: APP-AST-9.pdf

```text
Hello Vendor Debit team,

Please load the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: DELTA
validFrom: 2026-12-01
validTo: 2026-12-31
program: PRG-AST-9
approval: APP-AST-9
vendor: Aster Technologies
country: SG
currency: USD
reseller: R-AST-01
sku: SKU-AST-9
approved: 60
rate: 10

Line L1: SKU-AST-9 | reseller R-AST-01 | quantity 60 | currency USD | base 100 | funding 10

Please request any missing details before loading.
PM / GTM
```

## LC-S10 — RTV · replacement purchase order

Subject: Reference PRG-AST-10

Attachment: APP-AST-10.pdf

```text
Hello Vendor Debit team,

Please link the existing return authorization context for the following vendor-approved reference. I am the PM/GTM requester. The attached PDF is the supporting vendor approval. All loading details are in this email.

pricingMode: RETURN
program: PRG-AST-10
approval: APP-AST-10
vendor: Aster Technologies
country: SG
currency: USD
sku: SKU-AST-10
approved: 5
rate: 100

Line L1: SKU-AST-10 | reseller R-AST-01 | quantity 5 | currency USD | base 100 | funding 100

Please request any missing details before loading.
PM / GTM
```
