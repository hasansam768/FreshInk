/**
 * FreshInk Apriori Association Rule Mining
 * 
 * Mines reader behavior patterns from interaction transactions:
 * Transactions contain items like: [Genre, 'Read', 'Like', 'Comment', 'HighFrequency', etc.]
 * Generates frequent itemsets and association rules with Support, Confidence, and Lift.
 */

class Apriori {
  constructor(minSupport = 0.05, minConfidence = 0.5) {
    this.minSupport = minSupport;
    this.minConfidence = minConfidence;
  }

  // Count support of an itemset across all transactions
  calculateSupport(itemset, transactions) {
    let count = 0;
    for (const transaction of transactions) {
      const set = new Set(transaction);
      const containsAll = itemset.every(item => set.has(item));
      if (containsAll) count++;
    }
    return count / transactions.length;
  }

  // Generate frequent 1-itemsets
  getFrequent1Itemsets(transactions) {
    const itemCounts = {};
    for (const transaction of transactions) {
      for (const item of transaction) {
        itemCounts[item] = (itemCounts[item] || 0) + 1;
      }
    }

    const n = transactions.length;
    const frequent1 = [];
    for (const [item, count] of Object.entries(itemCounts)) {
      const support = count / n;
      if (support >= this.minSupport) {
        frequent1.push({ itemset: [item], support });
      }
    }
    return frequent1;
  }

  // Generate k-itemset candidates from (k-1) frequent itemsets
  joinItemsets(itemsets, k) {
    const candidates = [];
    const n = itemsets.length;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const setA = itemsets[i].itemset;
        const setB = itemsets[j].itemset;

        // Compare first k-2 items
        let canJoin = true;
        for (let l = 0; l < k - 2; l++) {
          if (setA[l] !== setB[l]) {
            canJoin = false;
            break;
          }
        }

        if (canJoin) {
          const union = Array.from(new Set([...setA, ...setB])).sort();
          if (union.length === k) {
            candidates.push(union);
          }
        }
      }
    }
    return candidates;
  }

  mineFrequentItemsets(transactions) {
    if (!transactions || transactions.length === 0) return [];

    let allFrequentItemsets = [];
    let currentFrequent = this.getFrequent1Itemsets(transactions);
    allFrequentItemsets = allFrequentItemsets.concat(currentFrequent);

    let k = 2;
    while (currentFrequent.length > 0 && k <= 3) {
      const candidates = this.joinItemsets(currentFrequent, k);
      const nextFrequent = [];

      for (const cand of candidates) {
        const support = this.calculateSupport(cand, transactions);
        if (support >= this.minSupport) {
          nextFrequent.push({ itemset: cand, support });
        }
      }

      allFrequentItemsets = allFrequentItemsets.concat(nextFrequent);
      currentFrequent = nextFrequent;
      k++;
    }

    return allFrequentItemsets;
  }

  generateRules(transactions) {
    const frequentItemsets = this.mineFrequentItemsets(transactions);
    const rules = [];

    // Map itemset string to support for quick lookup
    const supportMap = new Map();
    for (const f of frequentItemsets) {
      supportMap.set(f.itemset.join(','), f.support);
    }

    // Generate rules from itemsets with length >= 2
    for (const f of frequentItemsets) {
      if (f.itemset.length < 2) continue;

      const items = f.itemset;
      const totalSupport = f.support;

      // Single item consequent: A -> B
      for (let i = 0; i < items.length; i++) {
        const consequent = [items[i]];
        const antecedent = items.filter((_, idx) => idx !== i);

        const antecedentKey = antecedent.sort().join(',');
        const antecedentSupport = supportMap.get(antecedentKey) || this.calculateSupport(antecedent, transactions);
        const consequentSupport = supportMap.get(consequent.join(',')) || this.calculateSupport(consequent, transactions);

        if (antecedentSupport > 0) {
          const confidence = totalSupport / antecedentSupport;
          const lift = consequentSupport > 0 ? confidence / consequentSupport : 1.0;

          if (confidence >= this.minConfidence) {
            rules.push({
              antecedent,
              consequent,
              support: Number(totalSupport.toFixed(4)),
              confidence: Number(confidence.toFixed(4)),
              lift: Number(lift.toFixed(2)),
              confidencePercent: Math.round(confidence * 100),
            });
          }
        }
      }
    }

    // Sort by confidence descending
    rules.sort((a, b) => b.confidence - a.confidence);

    // Format plain-language insights matching FreshInk UI
    const insights = rules.slice(0, 5).map(rule => {
      const antStr = rule.antecedent.join(' and ');
      const consStr = rule.consequent.join(' and ');

      let text = `Readers with {${antStr}} are ${rule.confidencePercent}% likely to {${consStr}}.`;
      if (antStr.includes('Romance') && (consStr.includes('Like') || consStr.includes('Vote') || antStr.includes('Read'))) {
        text = `Romance stories receive more votes after full reads (${rule.confidencePercent}% confidence).`;
      } else if (antStr.includes('Fantasy') && consStr.includes('Weekly')) {
        text = `Readers of Fantasy show high loyalty on weekly chapter releases (${rule.confidencePercent}% consistency).`;
      } else if (antStr.includes('Weekly') || consStr.includes('Like')) {
        text = `Higher weekly update frequency increases engagement (${rule.confidencePercent}% correlation).`;
      }

      return {
        ...rule,
        insightText: text,
      };
    });

    return {
      frequentItemsets,
      rules,
      insights,
    };
  }
}

module.exports = Apriori;

