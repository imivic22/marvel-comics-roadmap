import { createContext, useContext } from 'react';

// Lets any node's flag button prefill + open the feedback modal without prop
// drilling. Value is a function: openFeedback(issueDisplayName).
export const FeedbackContext = createContext(() => {});
export const useFeedback = () => useContext(FeedbackContext);
