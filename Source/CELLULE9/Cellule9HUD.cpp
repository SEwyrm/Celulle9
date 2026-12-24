#include "Cellule9Game.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Kismet/GameplayStatics.h"

void ACellule9HUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || !GEngine) return;
    if (!Director.IsValid())
        Director=Cast<ACellule9World>(UGameplayStatics::GetActorOfClass(this,ACellule9World::StaticClass()));
    auto* P=Cast<ACellule9Pawn>(GetOwningPawn());
    const float W=Canvas->ClipX,H=Canvas->ClipY;
    const float S=FMath::Clamp(H/900.f,.65f,1.8f);
    const FLinearColor Ink(.018f,.026f,.024f,.82f);
    const FLinearColor Paper(.78f,.81f,.68f,1.f);
    const FLinearColor Signal(.9f,.46f,.13f,1.f);
    // Keep the centre clear while providing a precise interaction reticle.
    DrawRect(Paper,W*.5f-2*S,H*.5f-2*S,4*S,4*S);
    if (!Director.IsValid())
    {
        DrawRect(Ink,18*S,18*S,350*S,71*S);
        DrawRect(Signal,18*S,18*S,3*S,71*S);
        DrawText(TEXT("THE HOUSE   /   03:17"),Paper,30*S,25*S,GEngine->GetSmallFont(),1.15f*S);
        DrawText(TEXT("NE REPONDS PAS"),Signal,30*S,53*S,GEngine->GetSmallFont(),1.05f*S);
        DrawRect(Ink,18*S,H-66*S,FMath::Min(W-36*S,560*S),52*S);
        DrawText(TEXT("ZQSD / WASD  -  SOURIS  -  E : EXAMINER"),Paper,29*S,H-54*S,GEngine->GetSmallFont(),1.0f*S);
        FString HousePrompt=P ? P->FocusPrompt() : FString();
        if (!HousePrompt.IsEmpty())
        {
            DrawRect(Ink,W*.5f-165*S,H*.68f,330*S,38*S);
            DrawText(HousePrompt,Paper,W*.5f-150*S,H*.68f+8*S,GEngine->GetSmallFont(),1.0f*S);
        }
    }
    if (Director.IsValid())
    {
        DrawRect(Ink,18*S,18*S,320*S,71*S);
        DrawRect(Signal,18*S,18*S,3*S,71*S);
        DrawText(TEXT("CELLULE 9   /   TRANSIT"),Paper,30*S,25*S,GEngine->GetSmallFont(),1.15f*S);
        DrawText(Director->Chapter(),Signal,30*S,53*S,GEngine->GetSmallFont(),1.05f*S);
        if (Director->Completed())
        {
            DrawRect(Ink,W*.5f-230*S,H*.5f-65*S,460*S,130*S);
            DrawText(TEXT("FIN DE SERVICE"),Signal,W*.5f-105*S,H*.5f-43*S,GEngine->GetMediumFont(),1.15f*S);
            DrawText(TEXT("E / bouton d'action pour recommencer"),Paper,W*.5f-190*S,H*.5f+8*S,
                GEngine->GetSmallFont(),1.1f*S);
        }
        else
        {
            DrawRect(Ink,18*S,H-75*S,FMath::Min(W-36*S,560*S),62*S);
            DrawText(Director->Objective(),Paper,29*S,H-68*S,GEngine->GetSmallFont(),1.0f*S);
            if (!P || !P->bTouchUI)
                DrawText(TEXT("ZQSD / WASD  -  SOURIS  -  E : ACTION"),Signal,29*S,H-40*S,
                    GEngine->GetSmallFont(),.9f*S);
            FString Line=Director->Transmission();
            if (!Line.IsEmpty())
            {
                DrawRect(Ink,W*.5f-290*S,105*S,580*S,40*S);
                DrawText(Line,Paper,W*.5f-275*S,115*S,GEngine->GetSmallFont(),1.05f*S);
            }
            FString Prompt=P ? P->FocusPrompt() : FString();
            if (!Prompt.IsEmpty())
            {
                FString T=P->bTouchUI ? Prompt : TEXT("[ E ]  ")+Prompt;
                DrawRect(Ink,W*.5f-155*S,H*.68f,310*S,37*S);
                DrawText(T,Paper,W*.5f-140*S,H*.68f+8*S,GEngine->GetSmallFont(),1.1f*S);
            }
        }
    }
    if (P && P->bTouchUI)
    {
        auto Ring=[&](FVector2D C,float R,FLinearColor Color)
        {
            for (int32 I=0;I<32;++I)
            {
                float A=2*PI*I/32,B=2*PI*(I+1)/32;
                DrawLine(C.X+FMath::Cos(A)*R,C.Y+FMath::Sin(A)*R,
                    C.X+FMath::Cos(B)*R,C.Y+FMath::Sin(B)*R,Color,2*S);
            }
        };
        FVector2D C=P->bMoveTouch ? P->MoveTouchOrigin : FVector2D(W*.19f,H*.79f);
        Ring(C,54*S,Paper);
        if (P->bMoveTouch) Ring(P->MoveTouchPosition,16*S,Signal);
        Ring(FVector2D(W*.88f,H*.82f),40*S,Signal);
        DrawText(TEXT("ACTION"),Paper,W*.88f-26*S,H*.82f-7*S,GEngine->GetSmallFont(),S);
    }
}
