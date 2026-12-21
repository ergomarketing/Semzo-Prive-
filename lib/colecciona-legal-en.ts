/**
 * Traducción informativa al inglés de los textos de lib/colecciona-legal.ts.
 * La versión que la socia acepta, se guarda y se archiva en PDF es la española.
 * Al publicar una versión nueva allí, actualizar aquí (hay una prueba que lo exige).
 */
import type { ContractVars, DocBlock } from "./colecciona-legal"

export const EN_CONTRACT_VERSION = "v2"
export const EN_CONDITIONS_VERSION = "v3"

export function buildContractMainBlocksEn(v: ContractVars): DocBlock[] {
  return [
    { type: "title", text: "SEMZO PRIVÉ" },
    { type: "subtitle", text: "SALES CONTRACT FOR A SECOND-HAND ITEM · COLECCIONA MODE" },
    { type: "heading", text: "Parties" },
    {
      type: "paragraph",
      lead: "Seller:",
      text:
        "Erika González Ortiz, NIE Y8738588M, with address for notices at calle Tales de Mileto 1, " +
        "Urbanización Banana Beach, block C3, floor 2 FW, 29603 Marbella (Málaga), Spain, trading as a " +
        "self-employed professional under the registered brand SEMZO PRIVÉ (“SEMZO PRIVÉ”). Contact: info@semzoprive.com.",
    },
    {
      type: "paragraph",
      lead: "Buyer:",
      text:
        `${v.nombre_completo_socia}, with ${v.documento_socia || "the ID document shown on the invoice"}, with address for delivery and notices at ` +
        `${v.domicilio_envio || "the address registered in her member profile"}, ` +
        `email ${v.email_socia} and member number ${v.id_socia} (“the Buyer”), acting as a consumer.`,
    },
    { type: "heading", text: "Clauses" },
    { type: "paragraph", lead: "1. Subject and price.", text: "SEMZO PRIVÉ sells the Buyer the following item:" },
    {
      type: "table",
      rows: [
        ["Brand and model", `${v.marca} · ${v.modelo}`],
        ["Internal reference", v.referencia_nfc],
        ["Sale price (VAT included)", `€${v.precio_venta}`],
        ["Colecciona credit applied", `€${v.credito_aplicado}`],
        ["Final amount paid (VAT included)", `€${v.importe_final}`],
      ],
    },
    { type: "paragraph", text: "The Buyer makes this purchase voluntarily: her membership carried no obligation to buy." },
    {
      type: "paragraph",
      text:
        "Colecciona Credit is a bonus that SEMZO PRIVÉ grants to members under the Colecciona Programme Terms, " +
        `version ${v.version_condiciones_colecciona}, accepted by the Buyer and in force on the date of purchase, ` +
        "and is applied as a discount on the sale price at the time of purchase. Its amount may be calculated by " +
        "reference to the membership fees paid, but it is not a refund of those fees, which paid for the rental " +
        "service already provided, nor a payment on account of the price. It cannot be exchanged for money.",
    },
    {
      type: "paragraph",
      text:
        "All amounts include 21% VAT. The taxable base and VAT of this sale are calculated on the final amount " +
        "paid, after the discount, and are itemised on the invoice, which SEMZO PRIVÉ issues and sends to the " +
        "Buyer with the payment confirmation.",
    },
    {
      type: "paragraph",
      lead: "2. Nature of the item.",
      text:
        "The item is second-hand. It has been part of SEMZO PRIVÉ's membership rental service and may show signs " +
        "of wear from that service.",
    },
    {
      type: "paragraph",
      lead: "3. Condition of the item.",
      text:
        "Before the purchase, SEMZO PRIVÉ has informed the Buyer of the specific condition of the item through the " +
        "description and photographs in Annex I. The Buyer has had it in her possession during her membership and " +
        "declares that she knows its condition. Through an express acceptance, separate from the acceptance of this " +
        "contract, the Buyer accepts the characteristics described in Annex I, which therefore will not constitute " +
        "a lack of conformity.",
    },
    {
      type: "paragraph",
      lead: "4. Authenticity.",
      text:
        "SEMZO PRIVÉ guarantees that the item is original and authentic. Should the contrary be proven, SEMZO PRIVÉ " +
        "will refund the full amount paid and restore the Colecciona Credit applied, with no time limit. SEMZO PRIVÉ " +
        "is not affiliated with the brands whose items it sells.",
    },
    {
      type: "paragraph",
      lead: "5. Right of withdrawal.",
      text:
        "The Buyer has 14 calendar days from the date of purchase to withdraw without giving a reason. She may give " +
        "notice at info@semzoprive.com or with the form in Annex II. She must return the item, in the condition " +
        "described in Annex I, within 14 days of that notice. The Buyer bears the cost of return. SEMZO PRIVÉ will " +
        "refund the amount paid, by the same payment method, within 14 days, and restore the Colecciona Credit " +
        "applied. It may withhold the refund until it receives the item. The Buyer is liable for any loss of value " +
        "caused by use beyond what is necessary to check the nature of the item, taking the condition in Annex I as " +
        "the reference.",
    },
    {
      type: "paragraph",
      lead: "6. Legal guarantee.",
      text:
        "The parties agree, as the law allows for second-hand goods, a guarantee period of 1 year from delivery. It " +
        "covers any lack of conformity not described in Annex I and not caused by use after the purchase. As this is " +
        "a unique piece, the remedies are repair, a price reduction or termination of the contract with a refund of " +
        "the amount paid and restoration of the Colecciona Credit applied. To make a claim, the Buyer may write to " +
        "info@semzoprive.com.",
    },
    {
      type: "paragraph",
      lead: "7. Delivery and transfer of ownership.",
      text:
        "The item was sent to the Buyer at the address shown under “Parties”. As it is already in her possession, " +
        "delivery is deemed to take place on the date the payment is confirmed. At that moment ownership and risk " +
        "pass to the Buyer, and the item ceases to be part of the membership service.",
    },
    {
      type: "paragraph",
      lead: "8. Effects on the membership.",
      text:
        "The purchase does not change, suspend or cancel the Buyer's membership, which continues under its general " +
        "terms. Once the payment is confirmed, the Buyer may request a new bag from her plan under the usual " +
        "membership conditions.",
    },
    {
      type: "paragraph",
      lead: "9. Data protection.",
      text:
        "Controller: Erika González Ortiz (SEMZO PRIVÉ). The Buyer's data, including the date, time and IP address " +
        "of acceptance, are processed to manage this sale and keep proof of her acceptance, on the basis of " +
        "performance of the contract and compliance with legal obligations. They are kept for the statutory " +
        "limitation periods. More information and how to exercise your rights in the Privacy Policy.",
    },
    {
      type: "paragraph",
      lead: "10. Acceptance and filing.",
      text:
        "The Buyer accepts this contract electronically from her private member area. The accepted contract is sent " +
        "by email as a PDF and kept in that area, available at any time. The contract is drawn up in Spanish.",
    },
    {
      type: "paragraph",
      lead: "11. Complaints.",
      text:
        "The Buyer may send complaints to info@semzoprive.com. SEMZO PRIVÉ is not a member of any consumer " +
        "arbitration system or other alternative dispute resolution body. Official complaint forms are available " +
        "to the Buyer and may be requested at the same address.",
    },
    {
      type: "paragraph",
      lead: "12. Applicable law and jurisdiction.",
      text: "This contract is governed by Spanish law. The courts of the Buyer's place of residence have jurisdiction over any dispute.",
    },
  ]
}

export function buildAnnexBlocksEn(v: ContractVars): DocBlock[] {
  return [
    { type: "heading", text: "Annex I · Condition of the item" },
    { type: "paragraph", text: `Description of the condition of the item ${v.marca} · ${v.modelo} (${v.referencia_nfc}), with its visible signs of wear.` },
    {
      type: "table",
      rows: [
        ["Exterior (leather / fabric)", v.estado_exterior],
        ["Corners and edges", v.estado_esquinas],
        ["Handles, chain or strap", v.estado_asas],
        ["Hardware and clasp", v.estado_herrajes],
        ["Interior and lining", v.estado_interior],
        ["Accessories included", v.accesorios],
        ["Photographs", v.url_galeria_fotos],
      ],
    },
    { type: "note", text: "Express and separate acceptance: “I expressly accept the condition of the bag described and photographed in Annex I.”" },
  ]
}

export function buildWithdrawalFormBlocksEn(): DocBlock[] {
  return [
    { type: "heading", text: "Annex II · Withdrawal form" },
    { type: "note", text: "(Complete and send this form only if you wish to withdraw from the contract.)" },
    {
      type: "paragraph",
      text:
        "To Erika González Ortiz (SEMZO PRIVÉ), calle Tales de Mileto 1, Urbanización Banana Beach, " +
        "block C3, floor 2 FW, 29603 Marbella (Málaga), Spain. Email: info@semzoprive.com.",
    },
    { type: "paragraph", text: "I hereby give notice that I withdraw from my contract of sale of the following item: ____________________________ (brand, model and reference)." },
    { type: "paragraph", text: "Bought on: ______________" },
    { type: "paragraph", text: "Consumer's name: ____________________________" },
    { type: "paragraph", text: "Consumer's address: ____________________________" },
    { type: "paragraph", text: "Consumer's signature (only if the form is submitted on paper): ______________" },
    { type: "paragraph", text: "Date: ______________" },
  ]
}

export function buildConditionsBlocksEn(): DocBlock[] {
  return [
    { type: "title", text: "SEMZO PRIVÉ" },
    { type: "subtitle", text: "COLECCIONA PROGRAMME TERMS" },
    { type: "note", text: `Version ${EN_CONDITIONS_VERSION} · In force from 25 November 2026` },
    {
      type: "paragraph",
      text:
        "These terms govern the Colecciona programme of SEMZO PRIVÉ, the registered brand under which Erika González " +
        "Ortiz trades, NIE Y8738588M, of calle Tales de Mileto 1, Urbanización Banana Beach, block C3, floor 2 FW, " +
        "29603 Marbella (Málaga), Spain. They form part of the general membership terms and the member accepts them when she joins.",
    },
    { type: "heading", text: "1. What Colecciona is" },
    {
      type: "paragraph",
      text:
        "Colecciona lets members buy, if they wish, bags from the SEMZO PRIVÉ collection that they already know " +
        "because they have, or have had, them during their membership. SEMZO PRIVÉ decides which bags are available " +
        "in Colecciona at any time.",
    },
    { type: "heading", text: "2. Voluntary nature and nature of the fees" },
    {
      type: "paragraph",
      text:
        "The membership is a service of temporary access to luxury bags. It includes no obligation to buy and no " +
        "automatic right to acquire the bags, and a purchase never happens merely through the passage of time or by " +
        "reaching a certain amount of fees.",
    },
    {
      type: "paragraph",
      text:
        "Each membership fee pays only for the service provided in its period and is invoiced as such, with VAT. Fees " +
        "are not payments on account of the price of any bag and are not refunded, in whole or in part, if you buy.",
    },
    { type: "heading", text: "3. Who can buy" },
    {
      type: "paragraph",
      text:
        "Members with an active membership and no outstanding payments may buy in Colecciona, and only bags marked as " +
        "available in Colecciona that they have, or have had, during their membership.",
    },
    { type: "heading", text: "4. Colecciona price" },
    {
      type: "paragraph",
      text:
        "Each bag available in Colecciona has a sale price set and published by SEMZO PRIVÉ before the purchase, VAT " +
        "included. SEMZO PRIVÉ may update that price for future purchases; the price that applies is the one " +
        "published when you accept the sales contract.",
    },
    { type: "heading", text: "5. Colecciona Credit" },
    {
      type: "paragraph",
      text:
        "Colecciona Credit is a loyalty bonus that SEMZO PRIVÉ grants to its members, applied as a discount on the " +
        "Colecciona price at the time of purchase. The same rule applies to all members.",
    },
    {
      type: "paragraph",
      lead: "Calculation.",
      text:
        "Colecciona lets you accumulate 100% of the membership fees you pay as personal credit towards any eligible " +
        "SEMZO PRIVÉ bag, with a maximum discount of 40% on the sale price of the chosen bag. Every membership fee and " +
        "every Bag Pass paid with money generates credit for its full amount, VAT included. Fees paid before " +
        "activating Colecciona that belong to the current membership are included. Credit starts to accumulate from " +
        "the date the member activates Colecciona for a specific bag. Credit above the maximum discount is not lost: " +
        "it stays in the member's balance while her membership is active and can be applied to a later purchase. " +
        "Payments made with gift cards or coupons do not generate credit.",
    },
    { type: "paragraph", lead: "Limit.", text: "The credit applied to a purchase cannot exceed 40% of the sale price of the chosen bag." },
    {
      type: "paragraph",
      text:
        "Its amount may be calculated by reference to the fees paid, but it is not a refund of those fees or a balance " +
        "in the member's favour. It can only be used as a discount on a Colecciona purchase: it cannot be exchanged for " +
        "money, is not transferable to another person, is not refunded and is lost if the member ends her membership.",
    },
    { type: "paragraph", text: "The member can check her available credit at any time in her private area." },
    { type: "heading", text: "6. How to buy" },
    {
      type: "paragraph",
      text:
        "Before paying, the member sees the Colecciona price, the credit that applies and the final amount, and " +
        "accepts the sales contract and, expressly and separately, the condition of the bag described and photographed " +
        "in Annex I of that contract. Payment cannot be completed without both acceptances.",
    },
    { type: "heading", text: "7. Invoice and VAT" },
    {
      type: "paragraph",
      text:
        "SEMZO PRIVÉ issues an invoice for each purchase, showing the Colecciona price, the Colecciona Credit as a " +
        "separate discount line, the taxable base, the VAT and the final amount paid. VAT on the sale is calculated on " +
        "the final amount paid, after the discount.",
    },
    { type: "heading", text: "8. Withdrawal and guarantee" },
    {
      type: "paragraph",
      text:
        "The member keeps the right to withdraw from the purchase within 14 calendar days and the 1-year legal " +
        "guarantee, on the terms of the sales contract. If she withdraws, or the contract is terminated for lack of " +
        "conformity, the amount paid is refunded and the Colecciona Credit applied is restored.",
    },
    { type: "heading", text: "9. Effect on the membership" },
    {
      type: "paragraph",
      text:
        "The purchase does not change, suspend or cancel the membership, which continues under its general terms. Once " +
        "the payment is confirmed, the member may request a new bag from her plan under the usual conditions.",
    },
    { type: "heading", text: "10. Changes to these terms" },
    {
      type: "paragraph",
      text:
        "SEMZO PRIVÉ may change these terms for justified reasons, informing members by email at least one month in " +
        "advance. Changes apply from their effective date and do not reduce credit already generated by then. A member " +
        "who disagrees may end her membership before they take effect.",
    },
    { type: "heading", text: "11. Contact and applicable law" },
    { type: "paragraph", text: "For any question about Colecciona, members can write to info@semzoprive.com. These terms are governed by Spanish law." },
  ]
}
