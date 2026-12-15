import { offersSchema } from "@/lib/offer-schema";
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {defaultOffers,offerShippingSettings,quoteOffers} from '@/lib/offers';
import {pauseAutomaticOffers} from '@/lib/offer-pause';
import {countStands,resolveCheckoutShippingRule,shippingPolicyText,standsUntilFreeShipping} from '@/lib/shipping-rules';
import {getDefaultShippingSettings} from '@/lib/shipping-settings';
import {OfferSummary} from '@/components/cart/offer-summary';
import {ProductOffers} from '@/components/product/product-offers';
Object.assign(globalThis,{React});

describe('US shipping: $6.99 flat, free on 3+ stands',()=>{
 const live=()=>offerShippingSettings(getDefaultShippingSettings(),pauseAutomaticOffers(defaultOffers),'US');
 it.each([[1,3900,699,'flat'],[2,7800,699,'flat'],[3,11700,0,'free'],[5,19500,0,'free'],[10,39000,0,'free']] as const)('%i stand(s) at %i cents ships for %i',(stands,subtotal,amount,mode)=>{
  expect(resolveCheckoutShippingRule(subtotal,live(),stands)).toMatchObject({amountCents:amount,mode});
 });
 it('no longer ships every US order free, even when the saved Offers still list the US',()=>{
  const saved=offersSchema.parse({...defaultOffers,shipping:{...defaultOffers.shipping,freeCountryCodes:['US']}});
  expect(offerShippingSettings({shippingMode:'flat' as const},pauseAutomaticOffers(saved),'US').shippingMode).toBe('flat');
  const {freeCountryCodes,...legacy}=defaultOffers.shipping;
  expect(offerShippingSettings({shippingMode:'flat' as const},offersSchema.parse({...defaultOffers,shipping:legacy}),'US').shippingMode).toBe('flat');
 });
 it('does not apply a spend threshold unless an offer sets one',()=>{
  expect(resolveCheckoutShippingRule(100000,{shippingMode:'flat',flatShippingAmountCents:699},1).amountCents).toBe(699);
  expect(resolveCheckoutShippingRule(6000,{shippingMode:'flat',flatShippingAmountCents:699,freeShippingThresholdCents:6000},1).amountCents).toBe(0);
 });
 it('lets the stand rule be turned off or changed, and keeps manual and free modes',()=>{
  expect(resolveCheckoutShippingRule(11700,{shippingMode:'flat',flatShippingAmountCents:699,freeShippingMinStands:null},3).amountCents).toBe(699);
  expect(resolveCheckoutShippingRule(15600,{shippingMode:'flat',flatShippingAmountCents:699,freeShippingMinStands:5},4).amountCents).toBe(699);
  expect(resolveCheckoutShippingRule(3900,{shippingMode:'manual'},1)).toMatchObject({mode:'manual',amountCents:0});
  expect(resolveCheckoutShippingRule(3900,{shippingMode:'free'},1)).toMatchObject({mode:'free',amountCents:0});
 });
 it('counts stands across cart lines and says how many more are needed',()=>{
  expect(countStands([{quantity:1},{quantity:2}])).toBe(3);
  expect(standsUntilFreeShipping(live(),1)).toBe(2);
  expect(standsUntilFreeShipping(live(),2)).toBe(1);
  expect(standsUntilFreeShipping(live(),4)).toBe(0);
  expect(standsUntilFreeShipping({shippingMode:'manual'},1)).toBeNull();
 });
 it('shows the same policy sentence on product and pricing surfaces',()=>{
  expect(shippingPolicyText(getDefaultShippingSettings())).toBe('U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.');
  const offers=pauseAutomaticOffers(defaultOffers);
  const quote=quoteOffers([{productId:'google-review-stand',optionId:'branded_qr_direct',quantity:1,unitAmountCents:3900}],offers);
  const html=renderToStaticMarkup(React.createElement(ProductOffers,{settings:offers,shipping:getDefaultShippingSettings()}));
  expect(html).toContain('U.S. shipping is $6.99 per order, and free on orders of 3 or more stands.');
  expect(html).not.toContain('No minimum');
  expect(html).not.toContain('Automatic stand offers');
  expect(renderToStaticMarkup(React.createElement(OfferSummary,{quote,offers}))).not.toContain('No minimum');
 });
});
