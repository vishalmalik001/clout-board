import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { MIN_BID, MIN_OUTBID_INCREMENT } from "../domain/rules";
import { IS_DEMO, MODE_NOTICE } from "../siteMode";

export function RulesPage() {
  useDocumentTitle("Rules");
  return (
    <main id="main" className="page page--narrow">
      <div className="page-head">
        <h1 className="page-head__title">Rules</h1>
        <p className="page-head__lede">
          CloutBoard is a public leaderboard. No ads, no algorithm deciding placement. You pay to stand above everyone
          else, and rank is what you pay.
        </p>
      </div>
      <div className="prose">
        <h2>How ranking works</h2>
        <ul>
          <li>New listings start at ${MIN_BID}.</li>
          <li>Taking someone's spot costs at least ${MIN_OUTBID_INCREMENT} more than the current holder.</li>
          <li>Equal amounts keep the earlier listing ranked higher.</li>
          <li>Already listed? Raising your own listing only charges the difference.</li>
          <li>The Today board resets every day at midnight UTC. The All-time board never resets.</li>
        </ul>
        <h2>What you can list</h2>
        <ul>
          <li>A public Instagram or YouTube creator account.</li>
          <li>No private accounts, adult content, group chats or invite links.</li>
        </ul>
        <h2>After you pay</h2>
        <ul>
          {IS_DEMO ? (
            <>
              <li>Your listing is public immediately.</li>
              <li>A completed payment is what claims the rank. Payments are not refundable.</li>
              <li>This demo build processes no real payments.</li>
            </>
          ) : (
            <>
              <li>Your listing updates as soon as the payment is confirmed, usually within seconds.</li>
              <li>
                What you pay is added to the listing in full. If someone else pays while you are at checkout, your payment
                still counts, but your final rank can be lower than the one you aimed for.
              </li>
              <li>A completed payment is what claims the rank. Payments are not refundable.</li>
              <li>CloutBoard does not verify that a listing is run by the creator.</li>
              {MODE_NOTICE && <li>{MODE_NOTICE.text}</li>}
            </>
          )}
        </ul>
      </div>
    </main>
  );
}
