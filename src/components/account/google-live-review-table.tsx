"use client";
import {memo,useMemo} from 'react';
import {ReviewListRow} from './google-live-review-row';
import {matchesReview,matchesReviewRating} from './google-live-review-model';
import type {Post,Row,Workspace} from './google-live-review-types';
type Props={workspace:Workspace;reviews:Row[];reviewFilter:string;ratingFilter?:string;post:Post;refresh:()=>Promise<void>;aiAllowed:boolean;active:boolean;canPublish:boolean;limit?:number;moreHref?:string};
export const GoogleLiveReviewTable=memo(function GoogleLiveReviewTable({workspace,reviews,reviewFilter,ratingFilter='all',post,refresh,aiAllowed,active,canPublish,limit,moreHref}:Props){
 const visibleReviews=useMemo(()=>reviews.filter(review=>matchesReview(review,reviewFilter,workspace)&&matchesReviewRating(review,ratingFilter)),[reviews,reviewFilter,ratingFilter,workspace]);
 const shownReviews=limit?visibleReviews.slice(0,limit):visibleReviews;
 const hidden=visibleReviews.length-shownReviews.length;
 return <div className="tr-review-table-wrap tr-client-table-wrap"><table className="tr-review-table tr-client-table"><caption className="sr-only">Google reviews and reply drafts. Select a review row to open its details.</caption><thead><tr><th>Reviewer</th><th>Rating</th><th>Review (excerpt)</th><th>Reply status</th><th>Review date</th></tr></thead><tbody>{shownReviews.map(r=><ReviewListRow key={r.id} review={r} workspace={workspace} consentAt={workspace.consent_at} post={post} refresh={refresh} aiAllowed={aiAllowed} active={active} canPublish={canPublish}/>)}</tbody></table>{visibleReviews.length===0&&reviews.length>0&&<p className="p-4 text-sm">No reviews match these filters.</p>}{moreHref&&(hidden>0||Number(workspace.saved_count||0)>shownReviews.length)&&<p className="tr-review-see-all"><a href={moreHref}>See all {Number(workspace.saved_count||0)>visibleReviews.length&&reviewFilter==='all'&&ratingFilter==='all'?Number(workspace.saved_count).toLocaleString()+' ':''}reviews for {workspace.title||workspace.business_name} →</a></p>}</div>;
});
