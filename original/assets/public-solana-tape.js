const api = "https://api.geckoterminal.com/api/v2/networks/solana";
const sol = "So11111111111111111111111111111111111111112";

export function normalizeTrades(rows, mint) {
  return rows.flatMap(({id, attributes: trade}) => {
    const buy = trade.from_token_address === sol && trade.to_token_address === mint;
    const sell = trade.from_token_address === mint && trade.to_token_address === sol;
    if (!buy && !sell) return [];
    const amount = Number(buy ? trade.to_token_amount : trade.from_token_amount);
    const size = Number(buy ? trade.from_token_amount : trade.to_token_amount);
    const time = Date.parse(trade.block_timestamp);
    if (!id || !trade.tx_hash || ![amount,size,time].every(Number.isFinite) || amount <= 0 || size <= 0) return [];
    return [{key:"gecko/"+id, hash:trade.tx_hash, wallet:trade.tx_from_address,
      buy, amount, sol:size, price:size/amount, time}];
  });
}


// Verified on Solana: the issuance transaction minted the full supply and revoked mint authority.
const fixedIssuance = {
  "6nnv2Q6d5P3J4GLS74JW7r3CoA939w2qgMZZSyGCbLox": {
    tokens: 1000000000,
    signature: "4agyS5Xzh57C5Kp8iuczrritsyzJ4mcmD8jNe6tMRFopcdWHnL8ZuDhpEAzdWKQJeRZwLuKbvGMMbYazeYdpqxqx"
  }
};

function verifiedBurn(mint, supply) {
  const issuance = Object.hasOwn(fixedIssuance, mint) ? fixedIssuance[mint] : null;
  if (!issuance || !Number.isFinite(supply) || supply < 0 || supply > issuance.tokens) return null;
  const amount = issuance.tokens - supply;
  return {amount, percent: amount / issuance.tokens * 100, signature: issuance.signature};
}

function usdField(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function totalSupply(token) {
  if (token?.normalized_total_supply != null && token.normalized_total_supply !== "") {
    const supply = Number(token.normalized_total_supply);
    if (Number.isFinite(supply) && supply >= 0) return supply;
  }
  if (token?.total_supply == null || token.total_supply === "" || !Number.isInteger(token.decimals) || token.decimals < 0) return null;
  const supply = Number(token.total_supply) / 10 ** token.decimals;
  return Number.isFinite(supply) && supply >= 0 ? supply : null;
}

export function publicTapeReader(mint, signal) {
  const tokenId = "solana_" + mint, solId = "solana_" + sol;
  let pool, token, latest, nextRead = 0, nextDiscovery = 0;

  async function read(path) {
    const response = await fetch(api + path, {signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
    if (!response.ok) throw Error("GeckoTerminal returned " + response.status);
    return response.json();
  }

  return async () => {
    if (Date.now() < nextRead) {
      if (!latest) throw Error("Waiting to retry public market data");
      return latest;
    }
    nextRead = Date.now() + 20000;
    try {
      if (!pool || Date.now() >= nextDiscovery) {
        const list = await read("/tokens/" + mint + "/pools?include=base_token%2Cquote_token");
        pool = list.data.find(({relationships:r}) => {
          const base = r.base_token.data.id, quote = r.quote_token.data.id;
          return (base === tokenId && quote === solId) || (base === solId && quote === tokenId);
        });
        token = list.included?.find(item => item.id === tokenId)?.attributes;
        if (pool && totalSupply(token) === null) {
          try {
            const details = await read("/tokens/" + mint);
            if (details.data?.id === tokenId) token = {...token,...details.data.attributes};
          } catch (error) {
            if (signal.aborted) throw error;
          }
        }
        nextDiscovery = Date.now() + 120000;
      }
      const supply = totalSupply(token);
      const coin = {mint, symbol:token?.symbol || "HERTZLINE", totalSupply:supply,
        burn:verifiedBurn(mint, supply)};
      if (!pool) return latest = {mint,coin,trades:[],source:"gecko",noPool:true};
      const {attributes, relationships} = pool;
      const solSide = relationships.base_token.data.id === solId ? "base" : "quote";
      const usd = Number(attributes[solSide + "_token_price_usd"]) || null;
      const tokenSide = solSide === "base" ? "quote" : "base";
      const publicPool = {
        address: attributes.address,
        price: usdField(attributes[tokenSide + "_token_price_usd"]),
        volume: usdField(attributes.volume_usd?.h24),
        liquidity: usdField(attributes.reserve_in_usd),
        marketCap: usdField(attributes.market_cap_usd),
        fdv: usdField(attributes.fdv_usd)
      };
      const trades = await read("/pools/" + attributes.address + "/trades");
      return latest = {mint,coin,usd,publicPool,trades:normalizeTrades(trades.data,mint),source:"gecko"};
    } catch (error) {
      if (!latest || signal.aborted) throw error;
      return latest = {...latest,delayed:true};
    }
  };
}
