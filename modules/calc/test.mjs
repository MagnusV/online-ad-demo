import assert from 'node:assert/strict';
import './calc.js';

const {
  annuity,
  savings,
  futureValue,
  formatNumberEt,
  formatCurrencyEt,
  formatYearsEt
} = globalThis.AdModules.Calc.logic;

function approx(actual, expected, tolerance = 0.05) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Oodati ~${expected}, saadi ${actual}`
  );
}

// 1. Annuiteedi valem (tavaline juhtum: 20 000 €, 10% sissemakse -> 18 000 € laen, 60 kuud, 5,9%)
{
  const res = annuity(20000, 10, 60, 5.9);
  assert.equal(res.principal, 18000);
  approx(res.monthly, 347.15, 0.1);
  approx(res.totalInterest, res.monthly * 60 - 18000, 0.01);
}

// 2. Nullintress
{
  const res = annuity(12000, 0, 24, 0);
  assert.equal(res.principal, 12000);
  assert.equal(res.monthly, 500);
  assert.equal(res.totalInterest, 0);
}

// 3. Äärmused: 100% sissemakse ja 0 € hind
{
  const fullDown = annuity(30000, 100, 48, 5.9);
  assert.equal(fullDown.principal, 0);
  assert.equal(fullDown.monthly, 0);
  assert.equal(fullDown.totalInterest, 0);

  const zeroPrice = annuity(0, 10, 36, 5.9);
  assert.equal(zeroPrice.monthly, 0);
}

// 4. Kokkuhoiu valem
{
  const res = savings(600, 50);
  assert.ok(res.annualSavingsEur > 0);
  assert.ok(res.paybackYears > 0);

  const zeroArea = savings(600, 0);
  assert.equal(zeroArea.annualSavingsEur, 0);
  assert.equal(zeroArea.paybackYears, 0);
}

// 5. Kogumise valem (tulevikuväärtus)
{
  const zeroRate = futureValue(100, 10, 0);
  assert.equal(zeroRate.totalInvested, 12000);
  assert.equal(zeroRate.finalAmount, 12000);
  assert.equal(zeroRate.totalGain, 0);

  const withReturn = futureValue(200, 15, 6);
  assert.equal(withReturn.totalInvested, 36000);
  assert.ok(withReturn.finalAmount > 58000);
  approx(withReturn.totalGain, withReturn.finalAmount - 36000, 0.01);
}

// 6. Eesti vormindus
{
  assert.equal(formatNumberEt(1234567.89, 2), '1 234 567,89');
  assert.equal(formatCurrencyEt(347.15, 2), '347,15 €');
  assert.equal(formatCurrencyEt(24000, 0), '24 000 €');
  assert.equal(formatYearsEt(7.46), '7,5 a');
}

console.log('Kõik AdModules.Calc testid läbisid edukalt.');

// 7. Kokkuhoiu liugurid mõjutavad tulemust kogu ulatuses
{
  var a1 = savings(300, 45).annualSavingsEur;
  var a2 = savings(900, 45).annualSavingsEur;
  var a3 = savings(1800, 45).annualSavingsEur;
  assert.ok(a1 < a2 && a2 < a3, 'tarbimine peab tulemust mõjutama');
  assert.ok(savings(650, 30).annualSavingsEur < savings(650, 90).annualSavingsEur, 'katusepind peab tulemust mõjutama');
  console.log('Kokkuhoiu liugurite test läbis.');
}
